-- Toglie dal calendario le partite in cui non gioca la Roma
delete from public.matches
where home_team !~* 'roma' and away_team !~* 'roma';
