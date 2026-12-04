<img src="apps/web/public/marca/operadora-icon.png" width="40" height="40" alt="">

# Operadora Fortuna.Bet

Portal de demostración de la división de maquinitas de Fortuna.Bet. La operadora usa una identidad negra y dorada con un trébol en su logo, junto al logo de la Lotería de Mérida.

## Puesta en marcha local

Requiere Node.js 22 o superior y Docker Desktop. En PowerShell, desde la raíz del proyecto:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
npm.cmd ci
npm.cmd run dev
```

Si ya existe `apps/api/.env`, conserva tu configuración y agrega las variables que falten del archivo de ejemplo. El arranque prepara PostgreSQL, aplica las migraciones, carga los datos de demostración y levanta la web y la API. Los puertos predeterminados son 5173 para la web, 3000 para la API y 5433 para PostgreSQL. Para usar otros puertos, ajusta `PORT` o `FORTUNABET_WEB_PORT` en `apps/api/.env`. Si cambias el puerto local de PostgreSQL, usa el mismo valor en `FORTUNABET_DB_PORT` y en `DATABASE_URL`.

## Rutas y alcance

| Ruta | Contenido |
| --- | --- |
| `/` | Portada de la operadora con accesos a terminales VLT, documentación y soporte |
| `/productos`, `/productos/vlt` | Catálogo de 55 maquinitas con búsqueda y filtros, y ficha de terminales VLT |
| `/maquinitas/:id` | Ficha del juego con características, capturas, ayuda y manual en PDF |
| `/maquinitas/:id/jugar` | Juego demo con interfaz vintage, historial y verificación de rondas |
| `/nosotros`, `/faq`, `/soporte`, `/contacto` | Presentación de la operadora, preguntas frecuentes, ayuda y formulario |
| `/documentacion` | Manual técnico de terminales VLT con vista previa, descarga y QR |
| `/jugar`, `/resultados` | Catálogo jugable y resultados de los sorteos de demostración |
| `/manuales-juegos`, `/preguntas-frecuentes` | Biblioteca y ayuda para el área del jugador |
| `/deportes` | Cartelera de demostración cuando `SPORTS_ENABLED=true` |
| `/admin` | Backoffice existente. Los administradores consultan y atienden las solicitudes desde **Portal → Solicitudes** |

Las terminales VLT se presentan como una propuesta en evaluación. La plataforma opera en modo de demostración con saldos ficticios. Para mostrar el enlace de WhatsApp en Contacto, configura `PORTAL_WHATSAPP` con el número comercial de Fortuna.Bet en formato internacional, solo dígitos. El formulario funciona con la bandeja del backoffice.

Los juegos VLT se sincronizaron con [FORTUNA_BLT, rama principal en el commit 47321a4](https://github.com/marketplace2023/FORTUNA_BLT/tree/47321a4f117e189838d398acd8c191910207e8b7). Esta versión incorpora Club Frutal, Recta Final, la ruleta PixiJS de FortunaZoo y el gabinete arcade de las tragamonedas. La API sirve las pantallas y los recursos en `/api/v1/vlt`. Al abrir una demo, cada sesión nueva recibe 2.000 créditos ficticios compartidos entre las maquinitas. El botón **Recargar créditos demo** repone el saldo hasta 2.000 créditos cuando está por debajo de ese importe. El historial VLT se guarda en `apps/api/storage/vlt` con su propio libro de rondas. El código, los activos, las fichas PAR y las notas de terceros residen en `apps/api/vlt`.

El botón **Gabinete clásico · Retener** abre la presentación anterior en las 50 tragamonedas que la admiten. **Retener** mantiene los símbolos visibles durante el próximo giro manual hasta que el motor revela el resultado. Recta Final reserva las fichas mientras la ronda está abierta, liquida el boleto al cierre y muestra la foto del resultado al terminar. Los videos de las carreras no forman parte del código publicado por FORTUNA_BLT.

## Manuales operativos

Los PDF se sirven desde `apps/web/public/manuales`. Ejecuta `python scripts/generate-manuals.py` con ReportLab y pypdf instalados para regenerarlos.

Cada maquinita tiene su manual y reglamento en `apps/web/public/manuales/juegos/<id>.pdf`, enlazado desde su ficha en `/maquinitas/:id`. Incluye ficha técnica, símbolos especiales, funciones, formación de ganancias, tabla de pagos, datos de la simulación PAR, controles y reglamento. Los datos se leen del catálogo de `apps/api/vlt`. Para regenerarlos, con Chrome o Edge instalado, ejecuta `npm.cmd run manuales:juegos`. Agrega `-- --capturas` con la API encendida para renovar también las capturas de juego y ayuda en `apps/web/public/capturas/juegos`. Usa `-- --capturas-ayuda` para actualizar únicamente la vista de ayuda. Vuelve a generar el manual cada vez que cambie la matemática de un juego, porque cada manual indica su versión matemática. Los archivos en `docs/manuales-base` contienen las propuestas técnicas originales que se incorporan como anexos.

## Pruebas

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build -w @loteria/web
```

La documentación técnica heredada, con los comandos de pruebas de integración y los detalles de los módulos, está en [la guía del proyecto base](docs/base-loteria.md).

## Créditos fotográficos

Las fotografías se redimensionaron y optimizaron para el portal.

- Sala y terminales de referencia, por Lchung9779, con recorte y ajuste de color. [Sala](https://commons.wikimedia.org/wiki/File:Slot_Machines_at_the_Rio_Casino_in_Las_Vegas_1.jpg) · [Terminales](https://commons.wikimedia.org/wiki/File:Slot_Machines_at_the_Rio_Casino_in_Las_Vegas_2.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Pico Bolívar, por Wilfredor. [Original](https://commons.wikimedia.org/wiki/File:Pico_Bol%C3%ADvar,_Sierra_Nevada_de_M%C3%A9rida,_Venezuela.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Terminales, por Antoine Taveneaux. [Original](https://commons.wikimedia.org/wiki/File:Slot_machines.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Carreras, por Ayman Nakib Badhan. [Original](https://commons.wikimedia.org/wiki/File:The_horse_race.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- Estadio de Champasak. [Original](https://commons.wikimedia.org/wiki/File:Champasak_Stadium_during_at_night_22Jan2026.jpg) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
