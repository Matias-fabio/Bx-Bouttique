# ADR 0005: Carrito del invitado en una cookie httpOnly

- **Estado:** Aceptado
- **Fecha:** 2026-12-18

## Contexto

El MVP no tiene cuentas de cliente. El carrito tiene que sobrevivir entre páginas y visitas, y los precios y totales tienen que calcularse en el servidor.

## Decisión

1. La cookie `bx_cart` guarda solo `variantId:cantidad` (hasta 20 prendas y 10 unidades cada una). Es httpOnly y SameSite=Lax, y solo la escriben Server Actions.
2. Cada acción devuelve el carrito completo recalculado: precios de `catalog`, stock disponible (físico menos reservas) de `inventory` y tarifa de `shipping`. El navegador solo muestra lo que recibe.
3. Una cookie inválida o manipulada equivale a un carrito vacío.
4. Al agregar, la cantidad se recorta al stock disponible. No se reserva stock: eso pasa recién en el checkout (Corte 5).

## Alternativas descartadas

- **LocalStorage:** el servidor no lo ve. El contador del encabezado y los precios se calcularían recién en el navegador, con parpadeo, y el checkout tendría que recibir el carrito desde el cliente.
- **Tabla `carts` en la base:** escrituras por cada visita anónima y limpieza de carritos abandonados, sin beneficio en este alcance.

## Consecuencias

- Todas las páginas de la tienda son dinámicas (leen la cookie). Ya lo eran.
- El carrito no se comparte entre dispositivos.
