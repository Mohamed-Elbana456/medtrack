// بيانات مشروع Supabase.
// المشروع نفسه الذي يستخدمه تطبيق study-planner، وجداول MedTrack كلها تبدأ بـ mt_
// حتى لا تتعارض مع جداول التطبيق الآخر. الحماية بين المستخدمين عبر سياسات RLS.
// هذا مفتاح publishable/anon عام مخصص للواجهة الأمامية فقط — لا تضع secret key هنا أبداً.
export const SUPABASE_URL = "https://bnggpvgnrdavugvunmki.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_nUzM8TSIfg3k7xRLDx4R8Q_BTMsvaXH";
export const isSupabaseConfigured = !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.includes("YOUR-SUPABASE");
