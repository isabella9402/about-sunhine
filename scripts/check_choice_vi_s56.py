#!/usr/bin/env python3
"""Kiểm tra bản dịch câu trả lời (text_vi / better_vi) cho stage 5 và 6.

- Mọi choice có text_vi không rỗng.
- Mọi choice có better thì có better_vi không rỗng.
- text_vi / better_vi phải có chữ tiếng Việt (có dấu), trừ khi câu tiếng Anh
  chỉ là code hoặc emoji.

Dùng: python3 scripts/check_choice_vi_s56.py [thư mục stage ...]
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "src", "content", "missions")
DIRS = sys.argv[1:] or ["stage5", "stage6"]
VI = re.compile(r"[ăâđêôơưàảãạấầẩẫậắằẳẵặèẻẽẹếềểễệìỉĩịòỏõọốồổỗộớờởỡợùủũụứừửữựỳỷỹỵ]", re.I)


def code_or_emoji(s: str) -> bool:
    """Câu tiếng Anh không có từ nào (chỉ emoji/ký hiệu) hoặc nằm trọn trong `code`."""
    s = s.strip()
    return not re.search(r"[A-Za-z]{2,}", s) or bool(re.fullmatch(r"`[^`]+`", s))


errors, choices, betters = [], 0, 0
for d in DIRS:
    for f in sorted(glob.glob(os.path.join(ROOT, d, "*.json"))):
        m = json.load(open(f, encoding="utf-8"))
        for n in m["nodes"]:
            for i, c in enumerate(n.get("choices") or []):
                choices += 1
                where = f"{m['id']}/{n['id']}/{i}"
                pairs = [("text", "text_vi")]
                if "better" in c:
                    betters += 1
                    pairs.append(("better", "better_vi"))
                for en, vi in pairs:
                    v = (c.get(vi) or "").strip()
                    if not v:
                        errors.append(f"{where}: thiếu {vi}")
                    elif not VI.search(v) and not code_or_emoji(c[en]):
                        errors.append(f"{where}: {vi} không có chữ tiếng Việt: {v[:60]}")

print(f"{choices} choices, {betters} better trong {', '.join(DIRS)}")
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("OK")
