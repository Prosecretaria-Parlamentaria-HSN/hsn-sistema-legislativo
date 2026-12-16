# Worker de reportes del asistente

Recibe los reportes que los usuarios envían con el botón **"Reportar respuesta imprecisa"** del asistente y los guarda **de forma privada** en Cloudflare (no en este repo, que es público). Se guardan: la pregunta, la respuesta del asistente, el comentario y la fecha. **No se guarda ningún dato personal** (para limitar abusos solo se usa un código irreconocible por persona y por día, que se borra solo).

## Cómo está armado
- Código: `worker/reportes.js` (se pega en el editor del Worker de Cloudflare; el Worker **no** se actualiza solo desde GitHub).
- Cuenta de Cloudflare: la misma del Worker del asistente (`hsn-asistente`).
- Almacenamiento: un KV llamado `hsn-reportes`, conectado al Worker con el nombre de variable `REPORTES`.
- Código de lectura: secreto `REPORTES_CLAVE` (se define en Cloudflare; **nunca** va en el repo ni en un chat).
- La página sabe adónde enviar por `data/asistente_config.json` → `"reportes": "https://hsn-reportes.<cuenta>.workers.dev"`. Si ese dato no está, el botón no aparece.

## Aviso al celular (opcional)
Si en Cloudflare existe el secreto `NTFY_TOPIC`, cada reporte nuevo manda un aviso a la app gratuita **ntfy** (ntfy.sh) con el texto "Nuevo reporte #N". El aviso **no incluye** la pregunta, la respuesta ni el comentario. `NTFY_TOPIC` es un nombre inventado, largo y difícil de adivinar (funciona como contraseña del canal); quien quiera recibir los avisos instala la app y se suscribe a ese nombre. Si el secreto no está, no se envía ningún aviso y todo lo demás funciona igual. Cada reporte anota en la lista si el aviso salió o falló (por ejemplo, `aviso al celular: enviado` o `falló (HTTP 429)`); el aviso se reintenta hasta 3 veces y cada intento se corta a los 5 segundos si ntfy no responde (así el resultado siempre queda anotado). Al pie de la lista de reportes se muestra la **versión del Worker** (constante `VERSION` en `reportes.js`), para saber qué código está desplegado en Cloudflare; conviene cambiarla cada vez que se modifica el código.

## Cómo leer los reportes
Abrir en el navegador: `https://hsn-reportes.<cuenta>.workers.dev/?clave=EL_CODIGO`
(para bajarlos en JSON, agregar `&formato=json`). Se conservan los últimos 500.

## Límites
10 reportes por persona por día y 200 por día en total. Solo acepta pedidos desde `https://prosecretaria-parlamentaria-hsn.github.io`.

## Traspaso
Si cambia quien administra el sistema: dar acceso a la cuenta de Cloudflare (o recrear el Worker y el KV con estos pasos en otra cuenta), cambiar el secreto `REPORTES_CLAVE` y actualizar la URL en `data/asistente_config.json`.
