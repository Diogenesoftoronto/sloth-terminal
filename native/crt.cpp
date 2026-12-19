#include "raster.hpp"
#include <fcntl.h>
#include <pty.h>
#include <signal.h>
#include <sys/wait.h>
#include <unistd.h>

static int fail(const char *where) {
    fprintf(stderr, "Sloth CRT   %s   %s\n", where, SDL_GetError());
    return 1;
}

static int session(SDL_Window *window, Glass &glass, char **argv, const char *snapshot) {
    int w, h;
    SDL_GL_GetDrawableSize(window, &w, &h);
    int zoom = std::clamp(w / 108, 8, 22);
    winsize initial{};
    initial.ws_col = (int)(w * .929) / zoom;
    initial.ws_row = (int)(h * .905) / (zoom * 2);
    setenv("TERM", "xterm-256color", 1);
    setenv("COLORTERM", "truecolor", 1);
    setenv("SLOTH_CRT", "1", 1);
    // Preserve the outer command's stdout for the review screen's Print action.
    int outer = fcntl(STDOUT_FILENO, F_DUPFD, 3);
    if (outer >= 0) {
        char n[24];
        snprintf(n, sizeof n, "%d", outer);
        setenv("SLOTH_CRT_PRINT_FD", n, 1);
    }
    int master = -1;
    const pid_t pid = forkpty(&master, nullptr, nullptr, &initial);
    if (pid < 0) {
        perror("forkpty");
        return 1;
    }
    if (!pid) {
        execvp(argv[0], argv);
        _exit(127);
    }
    if (outer >= 0)
        close(outer);
    fcntl(master, F_SETFL, fcntl(master, F_GETFL) | O_NONBLOCK);
    Terminal term(master, initial.ws_col, initial.ws_row);
    Raster frame;
    frame.resize(term, w, h, zoom);
    bool stop = false, reaped = false, saved = false, fullscreen = false;
    int status = 0, mode = 2;
    auto start = SDL_GetTicks64();
    Uint64 nextPaint = start;
    SDL_StartTextInput();
    const float levels[] = {0, .42f, 1};
    while (!stop) {
        SDL_Event e;
        while (SDL_PollEvent(&e)) {
            switch (e.type) {
            case SDL_QUIT:
                stop = true;
                break;
            case SDL_WINDOWEVENT:
                if (e.window.event == SDL_WINDOWEVENT_SIZE_CHANGED) {
                    SDL_GL_GetDrawableSize(window, &w, &h);
                    if (w > 0 && h > 0)
                        frame.resize(term, w, h, zoom);
                } else if (e.window.event == SDL_WINDOWEVENT_EXPOSED)
                    term.dirty = true;
                break;
            case SDL_MOUSEWHEEL:
                term.wheel(e.wheel.y * (term.alternate ? 1 : 3));
                break;
            case SDL_TEXTINPUT:
                if (!(SDL_GetModState() & (KMOD_CTRL | KMOD_GUI)) || SDL_GetModState() & KMOD_MODE)
                    term.text(e.text.text);
                break;
            case SDL_KEYDOWN: {
                auto sym = e.key.keysym.sym;
                const unsigned mod = e.key.keysym.mod;
                if (sym == SDLK_F6) {
                    mode = (mode + 2) % 3;
                    SDL_SetWindowTitle(window, mode == 2   ? "Sloth Terminal    /    CRT"
                                               : mode == 1 ? "Sloth Terminal    /    Soft"
                                                           : "Sloth Terminal    /    Clear");
                    term.dirty = true;
                } else if (sym == SDLK_F11) {
                    fullscreen = !fullscreen;
                    SDL_SetWindowFullscreen(window, fullscreen ? SDL_WINDOW_FULLSCREEN_DESKTOP : 0);
                } else if ((mod & KMOD_CTRL) && (sym == SDLK_MINUS || sym == SDLK_EQUALS ||
                                                 sym == SDLK_PLUS || sym == SDLK_0)) {
                    zoom = sym == SDLK_0 ? std::clamp(w / 108, 8, 22)
                                         : std::clamp(zoom + (sym == SDLK_MINUS ? -1 : 1), 6, 28);
                    frame.resize(term, w, h, zoom);
                } else
                    term.key(sym, mod);
                break;
            }
            }
        }
        term.pump();
        auto now = SDL_GetTicks64();
        const bool capture = snapshot && now >= start + 1150;
        if (w > 0 && h > 0 && ((term.dirty && now >= nextPaint) || capture)) {
            frame.upload(term, glass);
            glass.draw((now - start) * .001f, levels[mode]);
            if (capture) {
                saved = saveScreen(snapshot, w, h);
                if (!saved)
                    fprintf(stderr, "Unable to save the CRT snapshot.\n");
                stop = true;
            }
            SDL_GL_SwapWindow(window);
            nextPaint = now + 13;
        }
        if (waitpid(pid, &status, WNOHANG) == pid) {
            reaped = true;
            stop = true;
        }
        if (!stop)
            SDL_Delay(5);
    }
    SDL_StopTextInput();
    close(master);
    if (!reaped) {
        kill(-pid, SIGHUP);
        for (int i = 0; i < 80; i++) {
            if (waitpid(pid, &status, WNOHANG) == pid) {
                reaped = true;
                break;
            }
            SDL_Delay(10);
        }
        if (!reaped) {
            kill(-pid, SIGKILL);
            waitpid(pid, &status, 0);
        }
    }
    if (snapshot)
        return saved ? 0 : 1;
    return WIFEXITED(status) ? WEXITSTATUS(status) : 0;
}

int main(int argc, char **argv) {
    int i = 1;
    const char *snapshot = nullptr;
    if (argc > 3 && !strcmp(argv[i], "--snapshot")) {
        snapshot = argv[i + 1];
        i += 2;
    }
    if (i >= argc - 1 || strcmp(argv[i], "--")) {
        fprintf(stderr, "Usage   sloth-crt [--snapshot file.png] -- command [args…]\n");
        return 2;
    }
    if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_EVENTS) != 0)
        return fail("SDL");
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_PROFILE_MASK, SDL_GL_CONTEXT_PROFILE_ES);
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_MAJOR_VERSION, 3);
    SDL_GL_SetAttribute(SDL_GL_CONTEXT_MINOR_VERSION, 0);
    SDL_GL_SetAttribute(SDL_GL_DOUBLEBUFFER, 1);
    SDL_Rect screen{};
    SDL_GetDisplayUsableBounds(0, &screen);
    int w = snapshot ? 1600 : std::clamp((int)(screen.w * .82), 720, 1376);
    int h = snapshot ? 1000 : std::clamp((int)(screen.h * .80), 490, 890);
    SDL_Window *window =
        SDL_CreateWindow("Sloth Terminal    /    F6 display    F11 fullscreen",
                         SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED, w, h,
                         SDL_WINDOW_OPENGL | SDL_WINDOW_RESIZABLE | SDL_WINDOW_ALLOW_HIGHDPI |
                             (snapshot ? SDL_WINDOW_HIDDEN : 0));
    if (!window)
        return fail("window");
    SDL_SetWindowMinimumSize(window, 560, 360);
    SDL_GLContext ctx = SDL_GL_CreateContext(window);
    if (!ctx)
        return fail("OpenGL ES 3");
    SDL_GL_SetSwapInterval(1);
    Glass glass;
    glass.init(true);
    int exitCode = session(window, glass, argv + i + 1, snapshot);
    glass.release();
    SDL_GL_DeleteContext(ctx);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return exitCode;
}
