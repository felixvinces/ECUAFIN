# ECUAFIN

App Android para llevar ingresos, gastos, cuentas bancarias, deudas y facturas. Los datos se guardan solo en el móvil.

## [Descargar la última APK](https://github.com/felixvinces/ECUAFIN/releases/latest/download/ECUAFIN.apk)

Requiere Android 8 o superior. Todas las versiones están en [Releases](https://github.com/felixvinces/ECUAFIN/releases).

Para actualizar, instala la nueva versión encima de la anterior. Guarda antes una copia de seguridad desde **Configurar**.

## Qué incluye

- Ingresos, gastos y transferencias por categoría y cuenta bancaria
- Cuentas por cobrar y por pagar, con abonos y repetición mensual
- Facturas en PDF por correo y WhatsApp
- Notificaciones de vencimientos
- Estadísticas, presupuestos y metas de ahorro
- Entrada con huella o con la clave del móvil

Las facturas son documentos comerciales. No reemplazan a la factura electrónica autorizada por el SRI.

## Para desarrollar

- `app/assets`: interfaz y cálculos
- `app/src`: parte nativa de Android
- `prototipo.html`: todas las pantallas con datos de ejemplo
- `node tools/test.js` y `node tools/test-factura.js`: pruebas
- `bash tools/compilar.sh`: genera la APK (necesita Android SDK 35 y Java 17)

La carpeta `firma` no está en el repositorio. Sin ella no se pueden publicar actualizaciones que se instalen sobre las versiones anteriores.

Para publicar una versión: sube `versionCode` y `versionName` en `app/AndroidManifest.xml`, compila, actualiza `NOVEDADES.md`, confirma los cambios y sube una etiqueta, por ejemplo `v2.1`.

---
by Felipe Alarcón
