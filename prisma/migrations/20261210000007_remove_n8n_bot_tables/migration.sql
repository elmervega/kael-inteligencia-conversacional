-- Retiro de n8n / bot de Telegram (2026-12-10).
-- Backup previo: /home/kaeladmin/backups/n8n-removal-20261210/
-- Solo tablas del bot en el esquema public. El esquema "agrivi" NO se toca.
DROP TABLE IF EXISTS "public"."kael_memory";
DROP TABLE IF EXISTS "public"."recordatorios";
DROP TABLE IF EXISTS "public"."conversation_memory";
DROP TABLE IF EXISTS "public"."reminders";

ALTER TABLE "public"."User" DROP COLUMN IF EXISTS "telegramChatId";
