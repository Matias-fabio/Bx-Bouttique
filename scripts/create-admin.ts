/**
 * Crea un administrador o le otorga el rol a un usuario existente.
 *
 * Uso (PowerShell):
 *   $env:ADMIN_PASSWORD = '...'   # solo si el usuario todavía no existe
 *   pnpm admin:create correo@ejemplo.com
 *
 * Requiere SUPABASE_SERVICE_ROLE_KEY en .env.local. El rol se guarda en app_metadata, que
 * solo puede modificarse con esa clave. Funciona con el registro público deshabilitado.
 */
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const MIN_PASSWORD_LENGTH = 12;
const USERS_PER_PAGE = 200;

try {
  process.loadEnvFile('.env.local');
} catch {
  // Sin .env.local: se usan las variables ya definidas en el proceso
}

async function findUserByEmail(
  supabase: SupabaseClient,
  email: string
): Promise<User | null> {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: USERS_PER_PAGE,
    });
    if (error) throw error;

    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < USERS_PER_PAGE) return null;
  }
}

async function createAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local'
    );
  }

  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Indicá el correo: pnpm admin:create correo@ejemplo.com');

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const existing = await findUserByEmail(supabase, email);
  if (existing) {
    const { error } = await supabase.auth.admin.updateUserById(existing.id, {
      app_metadata: { ...existing.app_metadata, role: 'admin' },
    });
    if (error) throw error;
    console.log(`✓ Rol admin otorgado a ${email}. Su contraseña no cambió.`);
    return;
  }

  const password = process.env.ADMIN_PASSWORD ?? '';
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Definí ADMIN_PASSWORD con al menos ${MIN_PASSWORD_LENGTH} caracteres para crear el usuario`
    );
  }

  const { error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'admin' },
  });
  if (error) throw error;
  console.log(
    `✓ Administrador ${email} creado. En el primer ingreso se vincula el TOTP.`
  );
}

createAdmin().catch((error: unknown) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
