-- Custom SQL migration file, put your code below! --
-- Límite de 5 peticiones sin terminar por usuario (D23). El servicio ya lo comprueba antes para dar un
-- error claro; estos triggers lo garantizan aunque dos escrituras lleguen a la vez. El mensaje del RAISE
-- es el que busca services/requests.ts para responder 409 active_limit_reached.
CREATE TRIGGER `requests_active_limit_insert`
BEFORE INSERT ON `requests`
WHEN NEW.`status` IN ('pending', 'in_progress')
  AND (
    SELECT COUNT(*) FROM `requests`
    WHERE `user_id` = NEW.`user_id` AND `status` IN ('pending', 'in_progress')
  ) >= 5
BEGIN
  SELECT RAISE(ABORT, 'active_limit_reached');
END;
--> statement-breakpoint
-- Solo cuenta pasar de terminada a activa: moverse entre pending e in_progress no suma.
CREATE TRIGGER `requests_active_limit_update`
BEFORE UPDATE OF `status` ON `requests`
WHEN NEW.`status` IN ('pending', 'in_progress')
  AND OLD.`status` NOT IN ('pending', 'in_progress')
  AND (
    SELECT COUNT(*) FROM `requests`
    WHERE `user_id` = NEW.`user_id` AND `status` IN ('pending', 'in_progress')
  ) >= 5
BEGIN
  SELECT RAISE(ABORT, 'active_limit_reached');
END;
