-- The stock manager's short menu now follows the login's role (MANAGER),
-- no longer the "Menaxher i stokut" title in Company structure. Logins with
-- that title keep their menu: they get the role (admins stay admins).
UPDATE "User" u
SET "stockRole" = 'MANAGER'
FROM "Employee" e
WHERE u."employeeId" = e.id
  AND e.role = 'Menaxher i stokut'
  AND u."stockRole" <> 'ADMIN';
