"""Generate the operational PDFs served by the Fortuna.Bet documentation page."""

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from pypdf import PdfReader, PdfWriter, Transformation
from pypdf.generic import RectangleObject
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps" / "web" / "public"
OUTPUT = PUBLIC / "manuales"
SOURCE_MANUALS = ROOT / "docs" / "manuales-base"
INSTITUTE = PUBLIC / "marca" / "instituto-loteria-merida.jpg"
OPERATOR_ICON = PUBLIC / "marca" / "operadora-icon.png"
WIDTH, HEIGHT = A4
MARGIN = 52
TEXT_WIDTH = WIDTH - 2 * MARGIN
BLACK = colors.HexColor("#090909")
DARK = colors.HexColor("#222222")
GOLD = colors.HexColor("#f0cb72")
GOLD_INK = colors.HexColor("#75501a")
GOLD_LINE = colors.HexColor("#b88a3b")
MUTED = colors.HexColor("#52504c")
CREAM = colors.HexColor("#fcf4e3")
WHITE = colors.white


@dataclass(frozen=True)
class Page:
    code: str
    label: str
    title: str
    intro: str
    sections: tuple[tuple[str, str], ...]
    note: str


VLT = (
    Page(
        "FB-OP-01", "TERMINALES DE VIDEOLOTERÍA",
        "Manual y reglamento de terminales VLT",
        "Guía para evaluar terminales en sala y probar el catálogo de demostración de Fortuna.Bet.",
        (
            ("1. Alcance de la evaluación",
             "Defina el punto, las terminales propuestas, los juegos del catálogo y el personal responsable. "
             "Emplee usuarios de prueba y créditos ficticios durante todo el recorrido."),
            ("2. Abrir la sesión",
             "Verifique identificador de terminal, versión, conectividad, periféricos y fecha y hora. "
             "Anote quién abre la sesión y confirme que el equipo se encuentra en ambiente de prueba."),
            ("3. Recorrido de la terminal",
             "El catálogo de demostración incluye 40 tragamonedas, Ruleta del Eclipse, FortunaZoo e Hipódromo Royale. "
             "Abra un juego y revise las reglas, el saldo de créditos y la apuesta antes de confirmar el giro o la jugada."),
            ("4. Retener rodillos",
             "En las tragamonedas, pulse Retener debajo de uno o varios rodillos. Pulse el mismo botón para desmarcarlo. "
             "En el próximo giro manual, los rodillos seleccionados permanecen quietos hasta que aparece el nuevo resultado. "
             "La selección se libera al revelar el giro. El motor sigue determinando todos los símbolos y premios. "
             "Durante el modo Auto, los botones Retener quedan deshabilitados."),
        ),
        "Los juegos funcionan con créditos ficticios. La instalación en terminales físicas está en evaluación.",
    ),
    Page(
        "FB-OP-01", "CONTROL DEL PUNTO",
        "Validación y cierre",
        "Use esta lista para documentar una prueba, asignar responsables y dejar evidencia de lo observado.",
        (
            ("5. Cierre y conciliación",
             "Compare los créditos de apertura y cierre con las jugadas registradas. Anote cualquier diferencia "
             "antes de abrir otra sesión."),
            ("6. Accesos y responsabilidades",
             "Separe las funciones de apertura, supervisión y revisión. Cada operador debe usar su propia cuenta "
             "de prueba. Limite el acceso al punto y al ambiente correspondiente."),
            ("7. Suspensión de una sesión",
             "Interrumpa la prueba si ocurre una pérdida de señal, una diferencia en los créditos o un resultado "
             "sin referencia. Registre la hora, el último paso completado y el estado del equipo."),
            ("8. Registro de incidencias",
             "Abra Soporte y elija Reportar incidencia. Incluya producto, hora de Caracas, identificador de equipo "
             "o sesión y pasos para reproducir el problema. Guarde la referencia del formulario."),
            ("9. Revisión antes de continuar",
             "Compruebe que cada terminal puede identificarse, que el estado de una sesión es visible y que "
             "cualquier interrupción deja un registro verificable. Anote los resultados de cada comprobación."),
        ),
        "Solo para evaluación de la propuesta. Los créditos, resultados y premios de prueba carecen de valor real.",
    ),
)

GENERAL = (
    Page(
        "FB-OP-02", "GUÍA DEL JUGADOR",
        "Manual y reglamento de lotería virtual y apuestas en línea",
        "Guía de la demostración de Fortuna.Bet para registro, jugadas, billetera y consulta de resultados.",
        (
            ("1. Registro e ingreso",
             "Desde Ingresar, acceda con su cuenta de prueba o complete el registro. Se requiere mayoría de edad "
             "y aceptación de las condiciones de demostración."),
            ("2. Preparar una jugada",
             "Entre al Portal de juegos. Elija el juego, un sorteo abierto, una modalidad y el monto ficticio. "
             "Revise los límites, los cupos y la hora de cierre antes de confirmar."),
            ("3. Consultar el ticket y el resultado",
             "Abra Jugadas y conserve la referencia del ticket. En Resultados, filtre por juego y fechas. "
             "En los sorteos internos, use los datos de verificación publicados con el resultado."),
            ("4. Billetera y juego responsable",
             "La billetera muestra por separado los saldos de prueba en bolívares y USDT. "
             "En Cuenta puede consultar y aplicar la autoexclusión. Consulte las reglas y modalidades en el manual de cada juego."),
        ),
        "Aplicación DEMO sin licencia. Los saldos, jugadas, premios y operaciones carecen de valor real.",
    ),
    Page(
        "FB-OP-02", "GUÍA DEL OPERADOR",
        "Sorteos, control y soporte",
        "El backoffice organiza las tareas de prueba según el rol asignado. Los calendarios y reportes se consultan en hora de Caracas.",
        (
            ("5. Revisar el calendario y la venta",
             "Abra Sorteos para conocer los estados, horarios y resultados. Consulte Riesgo y Mercado para revisar "
             "exposición y comportamiento de los juegos habilitados."),
            ("6. Publicar y verificar resultados",
             "Los sorteos internos generan un resultado verificable. Para un resultado manual, un operador propone "
             "el dato con evidencia y otro usuario autorizado lo confirma según la configuración."),
            ("7. Conciliar y revisar registros",
             "Revise Pagos y Auditoría según su rol. Mantenga separadas las monedas de prueba. "
             "Documente diferencias con la referencia de la jugada, el sorteo o el movimiento."),
            ("8. Atender solicitudes",
             "Un administrador puede consultar las solicitudes del portal en Backoffice > Solicitudes. "
             "Revise el detalle y marque la solicitud como resuelta al finalizar su atención."),
            ("9. Revisar productos y disponibilidad",
             "Las fichas del catálogo indican qué productos están disponibles en esta instalación. "
             "Deportes depende de su configuración. VLT e Hípica virtual se presentan como propuestas."),
        ),
        "Documentación operativa de Fortuna.Bet. Consulte los PDF de cada juego para sus reglas específicas.",
    ),
)


GAME_GUIDES = (
    ("MER-01-triple-andino.pdf", "Triple Andino",
     "Escribe los dígitos que pide la modalidad seleccionada. Triple, terminal, última cifra y las opciones combinadas "
     "usan distintas coincidencias. Revisa la descripción en el tablero antes de agregar la jugada."),
    ("MER-02-kino-teleferico.pdf", "Kino Teleférico",
     "Selecciona la modalidad y marca la cantidad de números indicada en la cuadrícula del 01 al 40. "
     "Revisa la selección completa y el criterio de aciertos antes de confirmar."),
    ("MER-03-frutas-del-paramo.pdf", "Frutas del Páramo",
     "Elige una fruta del tablero por nombre o número. Solo se pueden jugar las modalidades habilitadas "
     "en la demostración. Revisa el monto y el sorteo que aparecen en el ticket."),
    ("MER-04-terminal-nevado.pdf", "Terminal Nevado",
     "Escribe el terminal de dos cifras, incluido el cero inicial si corresponde. "
     "La pantalla indica qué coincidencias cubre la modalidad seleccionada."),
    ("MER-05-animalitos-de-merida.pdf", "Animalitos de Mérida",
     "Busca en el tablero de 70 animales por nombre o número. En Animal exacto, selecciona el animal, revisa "
     "el cupo disponible y agrega la jugada al ticket."),
    ("MER-06-centena-andina.pdf", "Centena Andina",
     "Escribe la combinación de cifras que pide la modalidad elegida. Conserva los ceros iniciales y confirma "
     "que se refleja la combinación esperada en el ticket."),
    ("MER-07-dupleta-de-montana.pdf", "Dupleta de Montaña",
     "Ingresa dos números distintos entre 00 y 99. Revisa el orden y confirma en el tablero cómo se evalúa "
     "la coincidencia en la modalidad elegida."),
    ("MER-08-cuatrifecta-de-cumbres.pdf", "Cuatrifecta de Cumbres",
     "Escribe la combinación de cuatro cifras o la parte que solicita la modalidad elegida. "
     "Comprueba el patrón antes de añadir la jugada."),
    ("MER-09-condor-dorado.pdf", "Cóndor Dorado",
     "Selecciona el número, el color o ambos según lo que pida la modalidad habilitada. "
     "Comprueba la selección que aparece en el ticket antes de confirmar."),
    ("MER-10-andes-5-estrella.pdf", "Andes 5 Estrella",
     "Marca los números que requiere la modalidad y selecciona una estrella cuando corresponda. "
     "Comprueba los números y la estrella mostrados antes de confirmar."),
)


def paragraph(canvas, value, y, *, size, leading, font, ink, width=TEXT_WIDTH, x=MARGIN):
    style = ParagraphStyle(
        "manual", alignment=TA_LEFT, fontName=font, fontSize=size, leading=leading, textColor=ink,
    )
    block = Paragraph(escape(value), style)
    _, height = block.wrap(width, HEIGHT)
    block.drawOn(canvas, x, y - height)
    return y - height


def header(canvas, logo, subtitle="OPERADORA FORTUNA.BET"):
    canvas.setFillColor(BLACK)
    canvas.rect(0, HEIGHT - 96, WIDTH, 96, fill=1, stroke=0)
    canvas.setFillColor(WHITE)
    canvas.setFont("Helvetica-BoldOblique", 24)
    canvas.drawString(MARGIN, HEIGHT - 50, "FORTUNA")
    word_width = canvas.stringWidth("FORTUNA", "Helvetica-BoldOblique", 24)
    canvas.setFillColor(GOLD)
    canvas.setFont("Times-BoldItalic", 24)
    canvas.drawString(MARGIN + word_width + 2, HEIGHT - 50, ".Bet")
    canvas.setFillColor(colors.HexColor("#e8ddc7"))
    canvas.setFont("Helvetica", 9)
    canvas.drawString(MARGIN, HEIGHT - 67, subtitle)
    canvas.drawImage(logo, WIDTH - MARGIN - 45, HEIGHT - 70, width=45, height=45)
    canvas.setStrokeColor(GOLD)
    canvas.setLineWidth(1.3)
    canvas.line(0, HEIGHT - 96, WIDTH, HEIGHT - 96)


def terminal_header(canvas, logo):
    canvas.setFillColor(BLACK)
    canvas.rect(0, HEIGHT - 96, WIDTH, 96, fill=1, stroke=0)
    canvas.drawImage(str(OPERATOR_ICON), MARGIN, HEIGHT - 67, width=42, height=42, mask="auto")
    canvas.setFillColor(WHITE)
    canvas.setFont("Helvetica-Bold", 23)
    canvas.drawString(MARGIN + 52, HEIGHT - 48, "Fortuna")
    width = canvas.stringWidth("Fortuna", "Helvetica-Bold", 23)
    canvas.setFillColor(GOLD)
    canvas.drawString(MARGIN + 52 + width, HEIGHT - 48, ".Bet")
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(MARGIN + 52, HEIGHT - 64, "OPERADORA VLT")
    canvas.drawImage(logo, WIDTH - MARGIN - 45, HEIGHT - 70, width=45, height=45)
    canvas.setStrokeColor(GOLD)
    canvas.setLineWidth(2)
    canvas.line(0, HEIGHT - 96, WIDTH, HEIGHT - 96)


def render_page(canvas, logo, page, page_number, total):
    terminal = page.code == "FB-OP-01"
    accent = GOLD_INK
    heading = BLACK
    if terminal:
        terminal_header(canvas, logo)
    else:
        header(canvas, logo)
    canvas.setFillColor(accent)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(MARGIN, HEIGHT - 126, f"{page.code}  /  {page.label}")
    title_size = 34 if terminal else 38
    title_font = "Helvetica-Bold" if terminal else "Times-Roman"
    y = paragraph(canvas, page.title, HEIGHT - 143, size=title_size, leading=39, font=title_font, ink=heading)
    y = paragraph(canvas, page.intro, y - 15, size=12, leading=18, font="Helvetica", ink=MUTED)
    y -= 23

    for title, text in page.sections:
        y = paragraph(canvas, title, y, size=13, leading=17, font="Helvetica-Bold", ink=accent)
        y = paragraph(canvas, text, y - 4, size=11.5, leading=17, font="Helvetica", ink=DARK)
        y -= 18

    note_height = 62
    note_bottom = 69
    if y < note_bottom + note_height + 9:
        raise ValueError(f"Content overlaps notes on page {page_number}: {page.title}")
    canvas.setFillColor(CREAM)
    canvas.roundRect(MARGIN, note_bottom, TEXT_WIDTH, note_height, 6, fill=1, stroke=0)
    paragraph(
        canvas, page.note, note_bottom + note_height - 14, size=10, leading=14,
        font="Helvetica-Bold", ink=heading, x=MARGIN + 13, width=TEXT_WIDTH - 26,
    )
    footer(canvas, page_number, total, terminal=terminal)
    canvas.showPage()


def footer(canvas, page_number, total, *, terminal=False):
    canvas.setStrokeColor(GOLD_LINE)
    canvas.line(MARGIN, 53, WIDTH - MARGIN, 53)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 8.5)
    version = "1.1" if terminal else "1.0"
    canvas.drawString(MARGIN, 37, f"Fortuna.Bet  /  Documentación de demostración  /  Versión {version}")
    canvas.drawRightString(WIDTH - MARGIN, 37, f"{page_number} de {total}")


def generate(filename, title, pages):
    canvas = Canvas(str(OUTPUT / filename), pagesize=A4, pageCompression=1, invariant=1)
    canvas.setTitle(title)
    canvas.setAuthor("Operadora Fortuna.Bet")
    canvas.setSubject("Documentación de demostración")
    logo = ImageReader(str(INSTITUTE))
    for number, page in enumerate(pages, start=1):
        bookmark = f"pagina-{number}"
        canvas.bookmarkPage(bookmark)
        canvas.addOutlineEntry(page.title, bookmark)
        render_page(canvas, logo, page, number, len(pages))
    canvas.save()


def generate_game(filename, name, selection):
    code = "-".join(filename.split("-")[:2])
    source = PdfReader(SOURCE_MANUALS / filename)
    total = len(source.pages) + 1
    intro = Page(
        code, "GUÍA DEL JUEGO", name,
        "Manual de uso de la demostración de Fortuna.Bet. La propuesta técnica se reproduce a continuación como anexo.",
        (
            ("1. Abre el juego", f"En Portal de juegos elige {name}. Consulta las modalidades disponibles, la hora de cierre "
             "y el estado del sorteo en hora de Caracas."),
            ("2. Prepara la selección", selection),
            ("3. Confirma y consulta", "Revisa el monto ficticio y el detalle de la jugada antes de confirmar. "
             "Conserva la referencia en Mis jugadas y consulta el resultado en la sección Resultados."),
            ("4. Consulta el anexo técnico", "El anexo conserva las reglas y tablas de la propuesta documental de base. "
             "Consulta en el juego las modalidades, horarios, límites y factores de premio vigentes en la demostración."),
        ),
        "Aplicación DEMO. Propuesta documental no oficial. Saldos, tickets y premios ficticios.",
    )

    buffer = BytesIO()
    canvas = Canvas(buffer, pagesize=A4, pageCompression=1, invariant=1)
    logo = ImageReader(str(INSTITUTE))
    render_page(canvas, logo, intro, 1, total)
    for number in range(2, total + 1):
        header(canvas, logo, f"{code}  /  ANEXO TÉCNICO DE LA PROPUESTA NO OFICIAL")
        footer(canvas, number, total)
        canvas.showPage()
    canvas.save()
    branded = PdfReader(buffer)

    writer = PdfWriter()
    writer.add_metadata({"/Title": f"Manual de {name} | Fortuna.Bet", "/Author": "Operadora Fortuna.Bet"})
    writer.add_page(branded.pages[0])
    writer.add_outline_item("Guía de la demostración", 0)
    annex_bottom, annex_top = 48, 750
    annex_width = 612
    scale = min(WIDTH / annex_width, (HEIGHT - 163) / (annex_top - annex_bottom))
    x = (WIDTH - annex_width * scale) / 2
    y = HEIGHT - 103 - annex_top * scale
    for index, original in enumerate(source.pages, start=1):
        # These archived Letter originals share a fixed running header and footer.
        # Crop only that furniture and place the unchanged body below the new brand header.
        original.cropbox = RectangleObject((0, annex_bottom, annex_width, annex_top))
        original.trimbox = original.cropbox
        target = writer.add_page(branded.pages[index])
        target.merge_transformed_page(original, Transformation().scale(scale).translate(x, y))
    writer.add_outline_item("Anexo técnico de la propuesta", 1)
    writer.write(OUTPUT / filename)


if __name__ == "__main__":
    generate("fortunabet-manual-vlt.pdf", VLT[0].title, VLT)
    generate("fortunabet-manual-loteria-en-linea.pdf", GENERAL[0].title, GENERAL)
    generate("fortunabet-manuales-y-reglamentos.pdf", "Manuales y reglamentos de Fortuna.Bet", VLT + GENERAL)
    for game in GAME_GUIDES:
        generate_game(*game)
