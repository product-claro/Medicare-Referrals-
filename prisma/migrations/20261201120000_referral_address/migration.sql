-- Direccion del paciente (acordado con Dave Soza el 30 nov 2026). Opcional en la base para no tocar los
-- referidos ya registrados; la API la exige al crear. Igual que nombre y apellido, nunca puede llevar un MBI.
ALTER TABLE referrals
  ADD COLUMN address_line1 text NULL CHECK (char_length(btrim(address_line1)) BETWEEN 3 AND 200 AND NOT contains_mbi(address_line1)),
  ADD COLUMN address_line2 text NULL CHECK (char_length(btrim(address_line2)) BETWEEN 1 AND 80 AND NOT contains_mbi(address_line2)),
  ADD COLUMN city          text NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 80 AND NOT contains_mbi(city)),
  ADD COLUMN state         text NULL CHECK (state ~ '^[A-Z]{2}$'),
  ADD COLUMN zip_code      text NULL CHECK (zip_code ~ '^[0-9]{5}(-[0-9]{4})?$');
