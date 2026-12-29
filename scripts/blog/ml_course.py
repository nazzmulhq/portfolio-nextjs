"""Apply the Bangla reading notes and Google MLCC illustrations on import."""
import json
import re
from html import escape
from pathlib import Path

LESSONS = json.loads(Path(__file__).with_name("ml_lessons.json").read_text("utf-8"))
BASE = "https://developers.google.com/machine-learning/crash-course"
DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def enrich(slug: str, html: str) -> str:
    if not slug:
        start = html.index('<h2 id="intro-1">')
        end = html.index('<h2 id="intro-2">')
        return (
            '<h2 id="intro-1">এই বইটা কী</h2>\n'
            '<p>Google-এর Machine Learning Crash Course-এর ১২টি বিষয় এখানে ৮টি বড় অধ্যায়ে সাজানো হয়েছে। '
            'নতুন হলে <a href="/blog/ml/prereqs-and-prework">প্রস্তুতি</a> দিয়ে শুরু করুন। '
            'আগে পড়ে থাকলে <a href="/blog/ml/exercises">৬৯টি অনুশীলন ও কুইজ</a> থেকে বেছে নিন।</p>\n'
            + html[end:].replace("চিত্রগুলো নতুন করে আঁকা হয়েছে", "নিজস্ব চিত্রের পাশাপাশি Google-এর মূল চিত্র বাংলা ক্যাপশনসহ রাখা হয়েছে")
        )
    if slug not in LESSONS:
        return html

    lesson = LESSONS[slug]
    url = BASE + "/" + lesson["source"]
    html = re.sub(re.escape(BASE) + r'/[^"]+/quiz"', url + '"', html, count=1)
    end = html.index("</div>", html.index('class="page-meta"')) + len("</div>")
    note = '<blockquote class="note"><p>' + escape(lesson["intro"]) + "</p></blockquote>"
    images = lesson["images"]
    if images:
        count = str(len(images)).translate(DIGITS)
        note += f'\n<details><summary>মূল চিত্র ও বাংলা ব্যাখ্যা ({count}টি)</summary>\n'
        for name, caption in images.items():
            path = "/blog-assets/ml/google/" + name
            caption = escape(caption)
            note += (
                f'<figure><a href="{path}"><img loading="lazy" decoding="async" '
                f'style="max-width:100%;height:auto;background:white" src="{path}" alt="{caption}"></a>'
                f'<figcaption>{caption}</figcaption></figure>\n'
            )
        note += (
            f'<p>মূল চিত্র © <a href="{url}">Google</a> · '
            '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · বাংলা ক্যাপশন সংযোজিত</p></details>'
        )
    return html[:end] + "\n" + note + "\n" + html[end:]
