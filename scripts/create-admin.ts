import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';

// Cargar variables de entorno locales si no están en process.env
if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env.local');
  } catch {}
}

async function createAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const databaseUrl = process.env.DATABASE_URL;

  if (!supabaseUrl || !supabaseAnonKey || !databaseUrl) {
    throw new Error('Faltan variables de entorno NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o DATABASE_URL en .env.local');
  }

  const email = process.argv[2] || 'admin@bxboutique.com';
  const password = process.argv[3] || 'Admin1234!';

  console.log(`🚀 Creando/verificando usuario admin: ${email}...`);

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  // 1. Intentar registrar el usuario en Supabase Auth
  const { error: signUpError } = await supabase.auth.signUp({
    email,
    password,
  });

  if (signUpError && !signUpError.message.includes('already registered')) {
    console.warn('Aviso en signUp:', signUpError.message);
  }

  // 2. Conectar a PostgreSQL para confirmar el email inmediatamente
  const sql = postgres(databaseUrl, { max: 1 });

  try {
    const updated = await sql`
      UPDATE auth.users 
      SET email_confirmed_at = COALESCE(email_confirmed_at, now()),
          confirmed_at = COALESCE(confirmed_at, now())
      WHERE email = ${email}
      RETURNING id, email, email_confirmed_at;
    `;

    if (updated.length === 0) {
      console.log('⚠️ No se encontró el usuario en auth.users todavía. Si ya existe, podés crearlo desde el Dashboard.');
    } else {
      console.log('✓ Usuario confirmado en base de datos auth.users:', updated[0].email);
    }

    console.log('\n==========================================');
    console.log('🎉 ¡USUARIO ADMINISTRADOR LISTO!');
    console.log(`📧 Email:    ${email}`);
    console.log(`🔑 Password: ${password}`);
    console.log('==========================================');
    console.log('\nYa podés ingresar en http://localhost:3000/admin/login');
    console.log('En el primer ingreso verás el código QR para vincular tu app de autenticación (Google Authenticator / Authy).\n');
  } catch (err: unknown) {
    console.error('Error al confirmar en base de datos:', err);
  } finally {
    await sql.end();
  }
}

createAdmin();
