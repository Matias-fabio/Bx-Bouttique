# ADR 0006: Cuentas de cliente optativas con código por email

- **Estado:** Aceptado (se implementa en el Corte 7b)
- **Fecha:** 2026-12-18

## Contexto

El alcance original dejaba afuera las cuentas de cliente: se compra como invitado y el seguimiento llega por email. El mantenedor quiere que cada cliente pueda ver sus pedidos, el estado y el detalle, con un ícono de acceso visible en el encabezado. Eso solo tiene sentido cuando existen pedidos (Corte 5), estados confirmados por el pago (Corte 6) y un proveedor de emails confiable (Corte 7).

## Decisión

1. **Las cuentas son optativas.** Se sigue pudiendo comprar como invitado: exigir registro baja la conversión.
2. **Login sin contraseña.** El cliente escribe su email, recibe un código de 6 dígitos (OTP de Supabase Auth, enviado con Resend como SMTP) y entra. No hay contraseñas guardadas ni flujo de recuperación, y el email queda verificado. Sin dependencias nuevas.
3. **Los pedidos se asocian por email verificado.** Desde el Corte 5, `orders` guarda el email del comprador normalizado (minúsculas, sin espacios). Un cliente ve todos los pedidos de su email, incluidos los que hizo como invitado antes de crear la cuenta.
4. **Dos accesos separados.** Los clientes entran por `/ingresar` y ven `/mi-cuenta`. Los administradores siguen entrando por `/admin/login` con TOTP obligatorio, y el panel exige `app_metadata.role = 'admin'`, que un cliente no puede asignarse. El ícono del encabezado, visible para todos, lleva al login, a "Mis pedidos" o al panel según la sesión.
5. **Un cliente solo lee sus propios pedidos.** La consulta filtra por el email de la sesión en el servidor. El cliente nunca elige qué email consultar.

## Alternativas descartadas

- **Email y contraseña:** suma recuperación de contraseña, contraseñas filtradas y más soporte, sin beneficio para una tienda chica.
- **Seguir solo con invitados y un enlace por pedido en el email:** es más simple, pero no da un historial de compras en un solo lugar, que es lo que se pidió.
- **Login con Google:** se puede agregar después. No reemplaza al email, porque no todos los compradores lo usan.

## Consecuencias

- Hay que habilitar el registro en Supabase Auth recién en el Corte 7b. Mientras tanto sigue deshabilitado.
- Se tratan datos personales de clientes registrados (Ley 25.326): hace falta política de privacidad (Corte 9) y la opción de borrar la cuenta.
- Hay que limitar los pedidos de código por email e IP para frenar bots y abuso del envío de emails.
- Cambia el alcance en `CLAUDE.md`: las cuentas de cliente pasan de "fuera de alcance" a "optativas".
