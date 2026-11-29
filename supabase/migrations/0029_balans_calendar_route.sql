-- Balans Studio: bookings in the regular calendar "Proefsessie | Balans Studio" come straight from the
-- campaign (confirmed by Ties, 29-11-2026). Data fix only; no schema change.
update client_calendars cc
set route = 'campagne', verified = true,
    notes = 'Reguliere agenda: boekingen rechtstreeks uit de campagne (bevestigd door Ties, 29-11-2026).'
from clients c
where cc.client_id = c.id and c.slug = 'balans-studio-oisterwijk' and cc.calendar_kind = 'proefsessie';
