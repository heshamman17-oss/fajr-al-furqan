# موقع قناة فجر الفرقان

الموقع الرسمي لقناة فجر الفرقان على يوتيوب، مستضاف على GitHub Pages:

https://heshamman17-oss.github.io/fajr-al-furqan/

## الملفات

- `index.html` — الصفحة الوحيدة.
- `assets/style.css` — التصميم (كحلي/أخضر غامق + ذهبي + كريمي).
- `assets/app.js` — حركات الظهور وشريط التنقل.
- `assets/` — الشعار والبانر وأيقونة التطبيق وصورة المشاركة.
- `scripts/refresh_videos.py` — يجيب آخر التلاوات والشورتس من خلاصة يوتيوب ويحدّث `index.html`.

## التحديث التلقائي

ملف `.github/workflows/refresh-videos.yml` يشغّل `scripts/refresh_videos.py` كل يوم ٢ صباحًا (UTC) ويحدّث قسمي «تلاوات كاملة» و«شورتس» تلقائيًا.

للتشغيل اليدوي من الجهاز:

```bash
python3 scripts/refresh_videos.py
```

## الروابط المستخدمة

- يوتيوب: https://www.youtube.com/@fajr-al.furqan-channel
- تيك توك: https://www.tiktok.com/@fajr.al.furqanchannel
- فيسبوك: https://www.facebook.com/FajrAlFurqanChannel/
- تطبيق فجر الفرقان: https://heshamman17-oss.github.io/Heshamtech/
