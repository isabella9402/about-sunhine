#!/usr/bin/env python3
"""Kiểm tra text_vi / better_vi cho stage 3 và stage 4.

Dùng lại bộ kiểm tra chung scripts/check_choice_vi.py, chỉ đổi thư mục mặc định.
Dùng: python3 scripts/check_choice_vi_stage34.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_choice_vi  # noqa: E402

if __name__ == "__main__":
    sys.argv = [sys.argv[0]] + (sys.argv[1:] or [
        "src/content/missions/stage3",
        "src/content/missions/stage4",
    ])
    sys.exit(check_choice_vi.main())
