#pragma once
#include <SDL.h>
#include <vterm.h>
#include <algorithm>
#include <deque>
#include <string>
#include <vector>
#include <unistd.h>
#include <sys/ioctl.h>
#include <errno.h>

// The window hosts a real PTY. OpenTUI, Unsloth and other interactive children
// all see the same terminal, including alternate-screen and bracketed paste.
class Terminal {
    using Line = std::vector<VTermScreenCell>;
    VTerm *term;
    VTermScreen *screen;
    VTermState *state;
    VTermScreenCallbacks callbacks{};
    VTermSelectionCallbacks selection{};
    char pasteBuffer[4096]{};
    std::string pending, clipboard;
    std::deque<Line> history;
    bool cursorVisible = true;
    int offset = 0;

    static int property(VTermProp prop, VTermValue *value, void *data) {
        auto &self = *static_cast<Terminal *>(data);
        if (prop == VTERM_PROP_CURSORVISIBLE)
            self.cursorVisible = value->boolean;
        if (prop == VTERM_PROP_ALTSCREEN) {
            self.alternate = value->boolean;
            self.offset = 0;
        }
        return 1;
    }
    static int push(int count, const VTermScreenCell *cells, void *data) {
        auto &self = *static_cast<Terminal *>(data);
        if (self.alternate)
            return 0;
        self.history.emplace_back(cells, cells + count);
        if (self.history.size() > 1500)
            self.history.pop_front();
        if (self.offset)
            self.offset = std::min(self.offset + 1, (int)self.history.size());
        return 1;
    }
    static int clear(void *data) {
        auto &self = *static_cast<Terminal *>(data);
        self.history.clear();
        self.offset = 0;
        return 1;
    }
    static void output(const char *str, size_t n, void *data) {
        auto &self = *static_cast<Terminal *>(data);
        if (self.pending.size() + n <= 1024 * 1024)
            self.pending.append(str, n);
    }
    // Accept writes for the TUI's explicit copy actions. Never answer clipboard
    // queries from the process in the terminal.
    static int copy(VTermSelectionMask, VTermStringFragment f, void *data) {
        auto &self = *static_cast<Terminal *>(data);
        if (f.initial)
            self.clipboard.clear();
        if (self.clipboard.size() + f.len > 512 * 1024)
            return 0;
        self.clipboard.append(f.str, f.len);
        if (f.final) {
            SDL_SetClipboardText(self.clipboard.c_str());
            self.clipboard.clear();
        }
        return 1;
    }

  public:
    bool dirty = true, alternate = false;
    int cols, rows, fd;
    Terminal(int master, int w, int h) : cols(w), rows(h), fd(master) {
        term = vterm_new(h, w);
        vterm_set_utf8(term, 1);
        vterm_output_set_callback(term, output, this);
        state = vterm_obtain_state(term);
        screen = vterm_obtain_screen(term);
        callbacks.settermprop = property;
        callbacks.sb_pushline = push;
        callbacks.sb_clear = clear;
        vterm_screen_set_callbacks(screen, &callbacks, this);
        selection.set = copy;
        vterm_state_set_selection_callbacks(state, &selection, this, pasteBuffer,
                                            sizeof pasteBuffer);
        vterm_screen_enable_altscreen(screen, 1);
        VTermColor fg, bg;
        vterm_color_rgb(&fg, 229, 241, 255);
        vterm_color_rgb(&bg, 11, 16, 27);
        vterm_screen_set_default_colors(screen, &fg, &bg);
        vterm_screen_reset(screen, 1);
    }
    ~Terminal() { vterm_free(term); }
    void resize(int width, int height) {
        if (width == cols && height == rows)
            return;
        cols = width;
        rows = height;
        offset = 0;
        vterm_set_size(term, rows, cols);
        winsize shape{};
        shape.ws_col = cols;
        shape.ws_row = rows;
        ioctl(fd, TIOCSWINSZ, &shape);
        dirty = true;
    }
    void feed(const char *data, size_t len) {
        vterm_input_write(term, data, len);
        vterm_screen_flush_damage(screen);
        dirty = true;
    }
    void pump() {
        char buffer[32768];
        for (int i = 0; i < 96; i++) {
            ssize_t n = read(fd, buffer, sizeof buffer);
            if (n <= 0)
                break;
            feed(buffer, (size_t)n);
        }
        while (!pending.empty()) {
            ssize_t n = write(fd, pending.data(), pending.size());
            if (n <= 0)
                break;
            pending.erase(0, (size_t)n);
        }
    }
    VTermPos cursor() const {
        VTermPos p{-1, -1};
        if (cursorVisible && !offset)
            vterm_state_get_cursorpos(state, &p);
        return p;
    }
    VTermScreenCell cell(int x, int y) const {
        VTermScreenCell c{};
        if (y < offset) {
            const Line &l = history[history.size() - offset + y];
            if (x < (int)l.size())
                c = l[x];
            else {
                c.width = 1;
                vterm_state_get_default_colors(state, &c.fg, &c.bg);
            }
        } else
            vterm_screen_get_cell(screen, {y - offset, x}, &c);
        vterm_screen_convert_color_to_rgb(screen, &c.fg);
        vterm_screen_convert_color_to_rgb(screen, &c.bg);
        if (c.attrs.reverse)
            std::swap(c.fg, c.bg);
        return c;
    }
    void text(const char *utf8) {
        offset = 0;
        output(utf8, strlen(utf8), this);
    }
    void paste() {
        char *content = SDL_GetClipboardText();
        if (!content)
            return;
        for (char *c = content; *c; ++c)
            if (*c == '\033' || *c == '\r' || *c == '\n')
                *c = ' ';
        if (strlen(content) <= 512 * 1024) {
            vterm_keyboard_start_paste(term);
            text(content);
            vterm_keyboard_end_paste(term);
        }
        SDL_free(content);
    }
    void wheel(int dy) {
        if (alternate) {
            for (int i = 0; i < std::min(abs(dy), 8); i++)
                vterm_keyboard_key(term, dy > 0 ? VTERM_KEY_UP : VTERM_KEY_DOWN, VTERM_MOD_NONE);
        } else {
            offset = std::clamp(offset + dy, 0, (int)history.size());
            dirty = true;
        }
    }
    void key(SDL_Keycode key, unsigned mod) {
        bool shift = mod & KMOD_SHIFT, ctrl = mod & KMOD_CTRL, alt = mod & KMOD_ALT;
        if ((key == SDLK_v && ctrl && shift) || (key == SDLK_INSERT && shift))
            return paste();
        if (shift && !alternate && (key == SDLK_PAGEUP || key == SDLK_PAGEDOWN))
            return wheel((key == SDLK_PAGEUP ? 1 : -1) * (rows - 2));
        if (offset) {
            offset = 0;
            dirty = true;
        }
        VTermModifier mask =
            (VTermModifier)((shift ? VTERM_MOD_SHIFT : 0) | (ctrl ? VTERM_MOD_CTRL : 0) |
                            (alt ? VTERM_MOD_ALT : 0));
        VTermKey code = VTERM_KEY_NONE;
        switch (key) {
        case SDLK_RETURN:
        case SDLK_KP_ENTER:
            code = VTERM_KEY_ENTER;
            break;
        case SDLK_TAB:
            code = VTERM_KEY_TAB;
            break;
        case SDLK_ESCAPE:
            code = VTERM_KEY_ESCAPE;
            break;
        case SDLK_BACKSPACE:
            code = VTERM_KEY_BACKSPACE;
            break;
        case SDLK_DELETE:
            code = VTERM_KEY_DEL;
            break;
        case SDLK_INSERT:
            code = VTERM_KEY_INS;
            break;
        case SDLK_HOME:
            code = VTERM_KEY_HOME;
            break;
        case SDLK_END:
            code = VTERM_KEY_END;
            break;
        case SDLK_PAGEUP:
            code = VTERM_KEY_PAGEUP;
            break;
        case SDLK_PAGEDOWN:
            code = VTERM_KEY_PAGEDOWN;
            break;
        case SDLK_UP:
            code = VTERM_KEY_UP;
            break;
        case SDLK_DOWN:
            code = VTERM_KEY_DOWN;
            break;
        case SDLK_LEFT:
            code = VTERM_KEY_LEFT;
            break;
        case SDLK_RIGHT:
            code = VTERM_KEY_RIGHT;
            break;
        default:
            if (key >= SDLK_F1 && key <= SDLK_F12)
                code = (VTermKey)VTERM_KEY_FUNCTION(key - SDLK_F1 + 1);
            else if ((ctrl || alt) && key >= 32 && key < 127)
                vterm_keyboard_unichar(term, key, mask);
            break;
        }
        if (code != VTERM_KEY_NONE)
            vterm_keyboard_key(term, code, mask);
    }
};
