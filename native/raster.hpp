#pragma once
#include "terminal.hpp"
#include "glass.hpp"
#include <pango/pangocairo.h>
#include <stdint.h>

class Raster {
    cairo_surface_t *surface = nullptr;
    cairo_t *cr = nullptr;
    PangoLayout *layout = nullptr;
    PangoFontDescription *font[4]{};
    std::vector<VTermScreenCell> cache;
    int w = 0, h = 0, dx = 0, dy = 0, cw = 0, ch = 0;
    VTermPos lastCursor{-1, -1};

    void clean() {
        if (!surface)
            return;
        g_object_unref(layout);
        for (auto f : font)
            pango_font_description_free(f);
        cairo_destroy(cr);
        cairo_surface_destroy(surface);
        surface = nullptr;
    }
    void setColor(VTermColor c) {
        cairo_set_source_rgb(cr, c.rgb.red / 255., c.rgb.green / 255., c.rgb.blue / 255.);
    }
    void box(int x, int y, int width, int height) {
        cairo_rectangle(cr, x, y, width, height);
        cairo_fill(cr);
    }
    void glyph(const VTermScreenCell &c, int x, int y) {
        const int span = cw * std::max(1, (int)c.width);
        const auto cp = c.chars[0];
        if (!cp || cp == ' ' || cp == 0xffffffffu || c.attrs.conceal)
            return;
        // Exact rectangles avoid hairline seams from the font's hinting.
        if (cp >= 0x2581 && cp <= 0x2588) {
            int n = (ch * (cp - 0x2580) + 4) / 8;
            return box(x, y + ch - n, span, n);
        }
        if (cp == 0x2580)
            return box(x, y, span, ch / 2);
        if (cp == 0x258f)
            return box(x, y, std::max(1, cw / 7), ch);
        if (cp == 0x2500 || cp == 0x2501)
            return box(x, y + ch / 2, span, cp == 0x2500 ? 1 : 2);
        if (cp == 0x2502)
            return box(x + cw / 2, y, 1, ch);
        char utf8[6 * VTERM_MAX_CHARS_PER_CELL + 1] = {};
        int len = 0;
        for (auto rune : c.chars) {
            if (!rune || !g_unichar_validate(rune))
                break;
            len += g_unichar_to_utf8(rune, utf8 + len);
        }
        pango_layout_set_font_description(layout, font[c.attrs.bold | (c.attrs.italic << 1)]);
        pango_layout_set_text(layout, utf8, len);
        PangoRectangle logical{};
        pango_layout_get_pixel_extents(layout, nullptr, &logical);
        const int left = x + (span - logical.width) / 2;
        const int top = y + (ch - logical.height) / 2;
        cairo_save(cr);
        cairo_rectangle(cr, x, y, span, ch);
        cairo_clip(cr);
        cairo_move_to(cr, left, top);
        pango_cairo_show_layout(cr, layout);
        cairo_restore(cr);
    }

  public:
    ~Raster() { clean(); }
    void resize(Terminal &term, int width, int height, int cellWidth) {
        clean();
        w = width;
        h = height;
        cw = cellWidth;
        ch = 2 * cw;
        int cols = std::max(1, (int)(w * .929) / cw);
        int rows = std::max(1, (int)(h * .905) / ch);
        term.resize(cols, rows);
        dx = (w - cols * cw) / 2;
        dy = (h - rows * ch) / 2;
        surface = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, w, h);
        cr = cairo_create(surface);
        cairo_set_source_rgb(cr, 11. / 255., 16. / 255., 27. / 255.);
        cairo_paint(cr);
        layout = pango_cairo_create_layout(cr);
        for (int i = 0; i < 4; i++) {
            font[i] = pango_font_description_from_string("Adwaita Mono, Noto Sans Mono, monospace");
            pango_font_description_set_absolute_size(font[i], cw * 1.56 * PANGO_SCALE);
            if (i & 1)
                pango_font_description_set_weight(font[i], PANGO_WEIGHT_BOLD);
            if (i & 2)
                pango_font_description_set_style(font[i], PANGO_STYLE_ITALIC);
        }
        cache.assign(cols * rows, VTermScreenCell{});
        term.dirty = true;
    }
    void upload(Terminal &term, Glass &glass) {
        auto cursor = term.cursor();
        for (int j = 0; j < term.rows; j++)
            for (int i = 0; i < term.cols; i++) {
                const auto c = term.cell(i, j);
                auto &prev = cache[j * term.cols + i];
                bool caret = cursor.row == j && cursor.col == i;
                if (!caret && !(lastCursor.row == j && lastCursor.col == i) &&
                    !memcmp(&c, &prev, sizeof c))
                    continue;
                prev = c;
                if (c.chars[0] == 0xffffffffu)
                    continue;
                int x = dx + i * cw, y = dy + j * ch, span = cw * std::max(1, (int)c.width);
                setColor(c.bg);
                box(x, y, span, ch);
                setColor(c.fg);
                glyph(c, x, y);
                if (c.attrs.underline)
                    box(x, y + ch - 2, span, 1);
                if (c.attrs.strike)
                    box(x, y + ch / 2, span, 1);
                if (caret) {
                    cairo_set_source_rgb(cr, .45, .95, .77);
                    box(x, y + ch - 3, cw, 2);
                }
            }
        lastCursor = cursor;
        cairo_surface_flush(surface);
        glass.upload(w, h, cairo_image_surface_get_data(surface));
        term.dirty = false;
    }
};

inline bool saveScreen(const char *path, int width, int height) {
    std::vector<uint32_t> rgba((size_t)width * height);
    glReadPixels(0, 0, width, height, GL_RGBA, GL_UNSIGNED_BYTE, rgba.data());
    if (glGetError() != GL_NO_ERROR)
        return false;
    auto image = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, width, height);
    for (int y = 0; y < height; y++) {
        auto *row = (uint32_t *)(cairo_image_surface_get_data(image) +
                                 y * cairo_image_surface_get_stride(image));
        for (int x = 0; x < width; x++) {
            unsigned pixel = rgba[(height - 1 - y) * width + x];
            row[x] = 0xff000000u | ((pixel & 255) << 16) | (pixel & 0xff00) | ((pixel >> 16) & 255);
        }
    }
    cairo_surface_mark_dirty(image);
    bool saved = cairo_surface_write_to_png(image, path) == CAIRO_STATUS_SUCCESS;
    cairo_surface_destroy(image);
    return saved;
}
