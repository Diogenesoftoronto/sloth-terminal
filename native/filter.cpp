// Headless RGBA8 pipe for screen recordings. Same shader as the live window.
#include <EGL/egl.h>
#include <math.h>
#include "glass.hpp"
static int eglError() {
    fprintf(stderr, "Could not create an EGL ES3 surface (0x%x). Try EGL_PLATFORM=surfaceless.\n",
            eglGetError());
    return 1;
}
int main(int argc, char **argv) {
    if (argc < 4 || argc > 5) {
        fprintf(stderr, "Usage   sloth-filter width height fps [fade-in-start-seconds]\n");
        return 2;
    }
    int w = atoi(argv[1]), h = atoi(argv[2]);
    float fps = atof(argv[3]);
    float start = argc == 5 ? atof(argv[4]) : -1.f;
    if (w < 16 || h < 16 || w > 8192 || h > 8192 || fps <= 0 || !isfinite(fps) || !isfinite(start))
        return 2;
    EGLDisplay display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (!eglInitialize(display, nullptr, nullptr))
        return eglError();
    const EGLint configAttrs[] = {EGL_SURFACE_TYPE,
                                  EGL_PBUFFER_BIT,
                                  EGL_RENDERABLE_TYPE,
                                  EGL_OPENGL_ES3_BIT,
                                  EGL_RED_SIZE,
                                  8,
                                  EGL_BLUE_SIZE,
                                  8,
                                  EGL_GREEN_SIZE,
                                  8,
                                  EGL_ALPHA_SIZE,
                                  8,
                                  EGL_NONE};
    EGLint count = 0;
    EGLConfig config;
    if (!eglChooseConfig(display, configAttrs, &config, 1, &count) || !count)
        return eglError();
    const EGLint contextAttrs[] = {EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE};
    const EGLint surfaceAttrs[] = {EGL_WIDTH, w, EGL_HEIGHT, h, EGL_NONE};
    EGLSurface surface = eglCreatePbufferSurface(display, config, surfaceAttrs);
    EGLContext ctx = eglCreateContext(display, config, EGL_NO_CONTEXT, contextAttrs);
    if (!eglMakeCurrent(display, surface, surface, ctx))
        return eglError();
    fprintf(stderr, "Sloth CRT   %s   %d x %d\n", glGetString(GL_RENDERER), w, h);
    Glass glass;
    glass.init(false);
    size_t len = (size_t)w * h * 4;
    auto *buffer = (unsigned char *)malloc(len);
    if (!buffer)
        return 1;
    size_t frame = 0;
    while (size_t n = fread(buffer, 1, len, stdin)) {
        if (n != len) {
            fprintf(stderr, "Partial RGBA frame\n");
            return 1;
        }
        float t = frame++ / fps;
        float k = fminf(1.f, fmaxf(0.f, (t - start) / .94f));
        if (k > 0) {
            glass.upload(w, h, buffer);
            glass.draw(t, k * k * (3 - 2 * k));
            glReadPixels(0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, buffer);
            if (glGetError() != GL_NO_ERROR)
                return 1;
        }
        if (fwrite(buffer, 1, len, stdout) != len)
            return 1;
    }
    fprintf(stderr, "Rendered %zu frames\n", frame);
    free(buffer);
    glass.release();
    eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    eglDestroyContext(display, ctx);
    eglDestroySurface(display, surface);
    eglTerminate(display);
    return ferror(stdin) || fflush(stdout) != 0;
}
