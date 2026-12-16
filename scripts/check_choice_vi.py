#!/usr/bin/env python3
"""Kiểm tra bản dịch câu trả lời (text_vi / better_vi) trong các mission.

Mỗi choice phải có `text_vi` không rỗng; choice nào có `better` thì phải có `better_vi`.
Bản dịch phải chứa chữ cái tiếng Việt có dấu, trừ khi câu tiếng Anh chỉ là code hoặc emoji.

Dùng: python3 scripts/check_choice_vi.py [thư mục ...]
Mặc định: src/content/missions/stage1 và src/content/missions/stage2
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DIRS = ["src/content/missions/stage1", "src/content/missions/stage2"]

VI_LETTERS = re.compile(
    "[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]",
    re.IGNORECASE,
)
CODE_ONLY = re.compile(r"^\s*`[^`]*`\s*$")


def needs_vietnamese(en: str) -> bool:
    """Câu tiếng Anh thuần code (`...`) hoặc chỉ có emoji/ký hiệu thì không bắt buộc có dấu."""
    if CODE_ONLY.match(en):
        return False
    return re.search(r"[A-Za-z]{2,}", en) is not None


def check_pair(where: str, en, vi, field: str, problems: list) -> None:
    if not isinstance(vi, str) or not vi.strip():
        problems.append(f"{where}: thiếu {field}")
        return
    if needs_vietnamese(en) and not VI_LETTERS.search(vi):
        problems.append(f"{where}: {field} không có chữ tiếng Việt: {vi!r}")


def main() -> int:
    dirs = sys.argv[1:] or DEFAULT_DIRS
    problems: list = []
    choices = betters = 0
    for folder in dirs:
        path = folder if os.path.isabs(folder) else os.path.join(ROOT, folder)
        for f in sorted(glob.glob(os.path.join(path, "*.json"))):
            with open(f, encoding="utf-8") as fh:
                mission = json.load(fh)
            name = os.path.basename(f)
            for node in mission.get("nodes", []):
                for i, ch in enumerate(node.get("choices") or []):
                    where = f"{name} [{node.get('id')}] choice {i}"
                    choices += 1
                    check_pair(where, ch.get("text", ""), ch.get("text_vi"), "text_vi", problems)
                    if "better" in ch:
                        betters += 1
                        check_pair(where, ch["better"], ch.get("better_vi"), "better_vi", problems)
    for p in problems:
        print(p)
    print(f"{choices} choices, {betters} với better, {len(problems)} lỗi")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
