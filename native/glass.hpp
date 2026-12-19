#pragma once
#include <GLES3/gl3.h>
#include <stdio.h>
#include <stdlib.h>
#include "shader.hpp"

struct Glass {
    GLuint program = 0, texture = 0;
    GLint resolution = -1, time = -1, strength = -1, window = -1;
    int w = 0, h = 0;

    static GLuint compile(GLenum stage, const char *source) {
        GLuint id = glCreateShader(stage);
        glShaderSource(id, 1, &source, nullptr);
        glCompileShader(id);
        GLint ok = 0;
        glGetShaderiv(id, GL_COMPILE_STATUS, &ok);
        if (!ok) {
            char message[4096] = {};
            glGetShaderInfoLog(id, sizeof message, nullptr, message);
            fprintf(stderr, "Sloth CRT shader failed\n%s\n", message);
            exit(1);
        }
        return id;
    }
    void init(bool live) {
        const char *vertex = R"(#version 300 es
        void main() {
            vec2 tri[3] = vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));
            gl_Position = vec4(tri[gl_VertexID],0,1);
        })";
        GLuint vs = compile(GL_VERTEX_SHADER, vertex);
        GLuint fs = compile(GL_FRAGMENT_SHADER, glassFragment);
        program = glCreateProgram();
        glAttachShader(program, vs);
        glAttachShader(program, fs);
        glLinkProgram(program);
        glDeleteShader(vs);
        glDeleteShader(fs);
        GLint ok = 0;
        glGetProgramiv(program, GL_LINK_STATUS, &ok);
        if (!ok) {
            char message[4096] = {};
            glGetProgramInfoLog(program, sizeof message, nullptr, message);
            fprintf(stderr, "Sloth CRT could not link the shaders\n%s\n", message);
            exit(1);
        }
        glUseProgram(program);
        resolution = glGetUniformLocation(program, "resolution");
        time = glGetUniformLocation(program, "seconds");
        strength = glGetUniformLocation(program, "amount");
        window = glGetUniformLocation(program, "windowMode");
        glUniform1i(window, live);
        glUniform1i(glGetUniformLocation(program, "pixels"), 0);
        glGenTextures(1, &texture);
        glBindTexture(GL_TEXTURE_2D, texture);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAX_LEVEL, 4);
        glDisable(GL_DITHER);
    }
    void upload(int width, int height, const void *bytes) {
        glBindTexture(GL_TEXTURE_2D, texture);
        if (width != w || height != h) {
            w = width;
            h = height;
            glViewport(0, 0, w, h);
            glUniform2f(resolution, (float)w, (float)h);
            glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, bytes);
        } else {
            glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, w, h, GL_RGBA, GL_UNSIGNED_BYTE, bytes);
        }
        glGenerateMipmap(GL_TEXTURE_2D);
    }
    void draw(float seconds, float intensity) {
        glUniform1f(time, seconds);
        glUniform1f(strength, intensity);
        glDrawArrays(GL_TRIANGLES, 0, 3);
    }
    void release() {
        glDeleteTextures(1, &texture);
        glDeleteProgram(program);
    }
};
