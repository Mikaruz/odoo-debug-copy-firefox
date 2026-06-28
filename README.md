# Odoo Dev QuickCopy para Firefox / Zen Browser

Extensión WebExtension enfocada en Odoo.

## Funcionalidad incluida

1. Activa automáticamente el modo debug en páginas `/web` de Odoo.
   - Si la URL no tiene `debug`, agrega `debug=1`.
   - Si ya tiene `debug=assets`, lo respeta.

2. Al hacer clic en el signo de interrogación técnico de Odoo, muestra un popup oscuro con botones para copiar:
   - Campo
   - Modelo
   - Tipo
   - Relación
   - Dominio
   - Contexto
   - Solo lectura
   - Requerido
   - Invisible
   - Etiqueta
   - Widget
   - Selección
   - Modificadores
   - Vista
   - ID de registro
   - Acción
   - Menú

3. También intenta agregar botones de copiado dentro del tooltip/popover nativo de Odoo cuando la estructura HTML lo permite.

## Instalación temporal en Firefox / Zen

1. Descomprimir el ZIP.
2. Abrir:

   ```text
   about:debugging#/runtime/this-firefox
   ```

3. Clic en **Load Temporary Add-on** / **Cargar complemento temporal**.
4. Seleccionar el archivo `manifest.json` de esta carpeta.
5. Abrir Odoo normalmente.

## Uso

1. Entra a Odoo.
2. La extensión agregará `debug=1` automáticamente si no existe.
3. Abre un formulario o lista.
4. Haz clic en el signo `?` del campo.
5. Aparecerá el popup con botones de copiado.

## Ajuste recomendado para producción

El archivo `manifest.json` usa `<all_urls>` para funcionar en localhost, dominios internos y servidores de prueba.

Para limitarlo a tus servidores, cambia:

```json
"permissions": [
  "<all_urls>",
  "clipboardWrite",
  "storage"
]
```

Por algo como:

```json
"permissions": [
  "http://localhost:8069/*",
  "https://conthabilidad.eymperu.net/*",
  "clipboardWrite",
  "storage"
]
```

Y en `content_scripts.matches` cambia `<all_urls>` por los mismos dominios.

## Nota técnica

La extensión intenta leer `data-tooltip-info`, que Odoo usa en modo desarrollador para renderizar tooltips técnicos. Si una vista personalizada no expone esa metadata, la extensión intenta leer el tooltip/popover visible y extraer pares tipo `Campo: valor`.
