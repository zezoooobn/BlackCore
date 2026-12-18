# BlackCore SMP — Website & Minecraft Linking Plugin

## 1. إعداد قاعدة البيانات (Supabase)
1. افتح مشروعك في **Supabase Dashboard**.
2. اذهب إلى **SQL Editor** ⬅️ **New Query**.
3. انسخ محتوى الملف `supabase/schema.sql` بالكامل وشغّله (**Run**).
4. لتفعيل تسجيل الدخول بالديسكورد: اذهب إلى **Authentication** ⬅️ **Providers** ⬅️ **Discord** وأدخل `Client ID` و `Client Secret`.
5. لتفعيل حماية الكابتشا في Supabase: اذهب إلى **Authentication** ⬅️ **Attack Protection** ⬅️ فعّل **Cloudflare Turnstile** وأدخل الـ **Secret Key**.

## 2. إعداد الموقع (Frontend)
1. افتح ملف `.env` وضع المفاتيح التالية:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your_anon_key
   VITE_TURNSTILE_SITE_KEY=your_turnstile_site_key
   ```
2. لتشغيل الموقع محلياً:
   ```bash
   npm install
   npm run dev
   ```
3. لبناء نسخة الإنتاج (للرفع على Vercel أو Netlify أو Cloudflare Pages):
   ```bash
   npm run build
   ```

## 3. بناء وتشغيل بلاجن ماينكرافت (`minecraft-plugin`)
1. داخل مجلد `minecraft-plugin` شغّل الأمر:
   ```bash
   mvn clean package
   ```
2. ارفع ملف `target/BlackCoreLink-1.0.0.jar` إلى مجلد `plugins/` في سيرفر ماينكرافت (Spigot / Paper).
3. شغّل السيرفر ثم افتح `plugins/BlackCoreLink/config.yml` وضع:
   - `supabase.url`: رابط مشروع Supabase.
   - `supabase.service-role-key`: مفتاح `service_role` السري (لا تشاركه مع أي شخص).
4. أعد تشغيل السيرفر، وسيعمل الأمر `/link <الكود>` فوراً!
