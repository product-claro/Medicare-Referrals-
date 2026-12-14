-- Evento de origen del prospecto (acordado con Dave Soza el 11 dic 2026): las clinicas organizan eventos
-- comunitarios y registran a los asistentes uno por uno o con carga masiva. Opcional: vacio = llego directo
-- a la clinica. Igual que el resto del texto libre, nunca puede llevar un MBI.
ALTER TABLE referrals
  ADD COLUMN event_name text NULL CHECK (char_length(btrim(event_name)) BETWEEN 2 AND 120 AND NOT contains_mbi(event_name));

CREATE INDEX ix_referrals_clinic_event ON referrals (clinic_id, event_name) WHERE event_name IS NOT NULL;
