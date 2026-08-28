document.addEventListener("DOMContentLoaded", function () {

// ================= SELECTS: REGIÓN / ORGANISMO / COMUNA =================

const organismoSelect = document.getElementById("organismo");
const regionSelect    = document.getElementById("region");
const ciudadSelect    = document.getElementById("ciudad");

Object.keys(regionesComunas).forEach(region => {
    const option = document.createElement("option");
    option.value = region;
    option.textContent = region;
    regionSelect.appendChild(option);
});

regionSelect.addEventListener("change", function () {
    ciudadSelect.innerHTML = '<option value="">Seleccione Comuna / Ciudad</option>';
    const comunas = regionesComunas[this.value];
    if (comunas) {
        comunas.forEach(comuna => {
            const option = document.createElement("option");
            option.value = comuna;
            option.textContent = comuna;
            ciudadSelect.appendChild(option);
        });
    }
});

serviciosSalud.sort();
seremisSalud.sort();

const grupoMinsal = document.createElement("optgroup");
grupoMinsal.label = "MINSAL";
minsalCentral.forEach(item => {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = item;
    grupoMinsal.appendChild(option);
});

const grupoServicios = document.createElement("optgroup");
grupoServicios.label = "Servicios de Salud";
serviciosSalud.forEach(servicio => {
    const option = document.createElement("option");
    option.value = servicio;
    option.textContent = servicio;
    grupoServicios.appendChild(option);
});

const grupoSeremi = document.createElement("optgroup");
grupoSeremi.label = "SEREMI de Salud";
seremisSalud.forEach(seremi => {
    const option = document.createElement("option");
    option.value = seremi;
    option.textContent = seremi;
    grupoSeremi.appendChild(option);
});

organismoSelect.appendChild(grupoMinsal);
organismoSelect.appendChild(grupoServicios);
organismoSelect.appendChild(grupoSeremi);

organismoSelect.addEventListener("change", function () {
    const region = organismoRegionMap[this.value];
    if (region) {
        regionSelect.value = region;
        regionSelect.disabled = true;
        regionSelect.style.opacity = '0.65';
        regionSelect.style.cursor = 'not-allowed';
        regionSelect.dispatchEvent(new Event("change"));
        ciudadSelect.value = "";
    } else {
        regionSelect.disabled = false;
        regionSelect.style.opacity = '';
        regionSelect.style.cursor = '';
    }
});


// ================= TIPO DE ATENCIÓN → HABILITA/DESHABILITA GRUPO A =================

const tipoSoporte = document.getElementById("tipoSoporte");
const tipoSCO     = document.getElementById("tipoSCO");
const grupoA      = document.getElementById("grupoA");

function actualizarGrupoA() {
    const esSoporte = tipoSoporte.checked;
    grupoA.classList.toggle('disabled-group', esSoporte);
    const radiosA = grupoA.querySelectorAll('input[type="radio"]');
    radiosA.forEach(r => { r.disabled = esSoporte; });
    if (esSoporte) {
        ['A1','A2','A3','A4','A5'].forEach(codigo => {
            const na = grupoA.querySelector(`input[name="item_${codigo}"][value="NA"]`);
            if (na) na.checked = true;
        });
    }
}
tipoSoporte.addEventListener('change', actualizarGrupoA);
tipoSCO.addEventListener('change', actualizarGrupoA);


// ================= RESUELVE → HABILITA CAMPOS DE DERIVACIÓN =================

const resuelveMDA    = document.getElementById("resuelveMDA");
const resuelveMinsal = document.getElementById("resuelveMinsal");
const resolutorNombre = document.getElementById("resolutorNombre");
const resolutorHora   = document.getElementById("resolutorHora");

function actualizarResuelve() {
    const derivaMinsal = resuelveMinsal.checked;
    resolutorNombre.disabled = !derivaMinsal;
    resolutorHora.disabled   = !derivaMinsal;
    if (!derivaMinsal) { resolutorNombre.value = ''; resolutorHora.value = ''; }
}
resuelveMDA.addEventListener('change', actualizarResuelve);
resuelveMinsal.addEventListener('change', actualizarResuelve);


// ================= TABLA DE PENDIENTES Y DERIVACIONES =================

const pendientesBody  = document.getElementById("pendientesBody");
const pendientesVacio = document.getElementById("pendientesVacio");

function actualizarVisibilidadPendientes() {
    pendientesVacio.style.display = pendientesBody.children.length ? 'none' : 'block';
}

function agregarPendiente(itemPrefill) {
    const row = document.createElement('tr');
    row.innerHTML = `
        <td class="col-item"><input type="text" class="pend-item" value="${itemPrefill || ''}" placeholder="Ítem"></td>
        <td><textarea class="pend-causa" rows="1" placeholder="Causa exacta"></textarea></td>
        <td><textarea class="pend-informado" rows="1" placeholder="Informado por / derivado a"></textarea></td>
        <td class="col-hora"><input type="time" class="pend-hora"></td>
        <td class="col-remove"><button type="button" class="btn-remove-row" title="Eliminar fila">✕</button></td>
    `;
    row.querySelector('.btn-remove-row').addEventListener('click', () => {
        row.remove();
        actualizarVisibilidadPendientes();
    });
    pendientesBody.appendChild(row);
    actualizarVisibilidadPendientes();
    return row;
}

document.getElementById("btnAddPendiente").addEventListener('click', () => agregarPendiente(''));

// Al marcar "P" en cualquier ítem del checklist, se agrega automáticamente una fila
// de pendiente con el código del ítem prellenado (si aún no existe una fila para ese ítem).
document.querySelectorAll('.exec-row').forEach(row => {
    const codigo = row.getAttribute('data-item');
    const radios = row.querySelectorAll(`input[name="item_${codigo}"]`);
    radios.forEach(radio => {
        radio.addEventListener('change', function () {
            if (this.value === 'P') {
                const yaExiste = Array.from(pendientesBody.querySelectorAll('.pend-item'))
                    .some(inp => inp.value.trim().toUpperCase() === codigo);
                if (!yaExiste) {
                    const nuevaFila = agregarPendiente(codigo);
                    const causaInput = nuevaFila.querySelector('.pend-causa');
                    if (causaInput) causaInput.focus();
                }
            }
        });
    });
});

actualizarVisibilidadPendientes();


// ================= FIRMA DIGITAL (doble: técnico y referente) =================

const firmasState = {};

function inicializarFirma(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    firmasState[canvasId] = { drawing: false, hasSignature: false, ctx };

    function applyCtxStyles() {
        ctx.lineWidth   = 2.5;
        ctx.lineCap     = "round";
        ctx.lineJoin    = "round";
        ctx.strokeStyle = "#1e2d3d";
    }

    // Guardamos el último tamaño real (CSS) del canvas para poder detectar
    // si un evento "resize" corresponde a un cambio de tamaño genuino
    // (ej. rotar el celular) o es "ruido" causado por el teclado virtual
    // (que en muchos navegadores móviles dispara "resize" en la ventana
    // cada vez que aparece/desaparece, aunque el canvas no cambie de tamaño).
    let lastCanvasWidth  = 0;
    let lastCanvasHeight = 0;

    function resizeCanvas() {
        const rect = canvas.getBoundingClientRect();

        // Si el tamaño visual del canvas no cambió, no hacemos nada.
        // Esto evita que el teclado del celular (al enfocar CUALQUIER
        // campo del formulario, no solo la firma) borre la firma ya
        // dibujada, ya que reasignar canvas.width/height SIEMPRE borra
        // el contenido del canvas, aunque sea al mismo valor.
        if (rect.width === lastCanvasWidth && rect.height === lastCanvasHeight) {
            return;
        }

        // Si el tamaño sí cambió de verdad (ej. rotación de pantalla),
        // guardamos el dibujo actual para restaurarlo después, en vez
        // de perder la firma del usuario.
        const state = firmasState[canvasId];
        const dataUrlPrevio = (state && state.hasSignature) ? canvas.toDataURL() : null;

        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width  = rect.width  * ratio;
        canvas.height = rect.height * ratio;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(ratio, ratio);
        applyCtxStyles();

        lastCanvasWidth  = rect.width;
        lastCanvasHeight = rect.height;

        if (dataUrlPrevio) {
            const img = new Image();
            img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
            img.src = dataUrlPrevio;
        }
    }

    window.addEventListener("resize", resizeCanvas);
    requestAnimationFrame(() => requestAnimationFrame(resizeCanvas));

    function getPosition(event) {
        const rect   = canvas.getBoundingClientRect();
        const scaleX = canvas.width  / rect.width  / (window.devicePixelRatio || 1);
        const scaleY = canvas.height / rect.height / (window.devicePixelRatio || 1);
        if (event.touches) {
            return {
                x: (event.touches[0].clientX - rect.left) * scaleX,
                y: (event.touches[0].clientY - rect.top)  * scaleY
            };
        }
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top)  * scaleY
        };
    }

    function startDraw(e) {
        e.preventDefault();
        firmasState[canvasId].drawing = true;
        const pos = getPosition(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        const ph = document.getElementById(canvasId + 'Placeholder');
        if (ph) ph.style.opacity = '0';
    }

    function draw(e) {
        if (!firmasState[canvasId].drawing) return;
        e.preventDefault();
        const pos = getPosition(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        firmasState[canvasId].hasSignature = true;
    }

    function endDraw() { firmasState[canvasId].drawing = false; }

    canvas.addEventListener("mousedown",  startDraw);
    canvas.addEventListener("mousemove",  draw);
    canvas.addEventListener("mouseup",    endDraw);
    canvas.addEventListener("mouseleave", endDraw);
    canvas.addEventListener("touchstart", startDraw, { passive: false });
    canvas.addEventListener("touchmove",  draw,      { passive: false });
    canvas.addEventListener("touchend",   endDraw);
}

window.limpiarFirma = function (canvasId) {
    const canvas = document.getElementById(canvasId);
    const state  = firmasState[canvasId];
    if (!canvas || !state) return;
    state.ctx.clearRect(0, 0, canvas.width, canvas.height);
    document.getElementById(canvasId + 'Base64').value = '';
    const ph = document.getElementById(canvasId + 'Placeholder');
    if (ph) ph.style.opacity = '1';
    state.hasSignature = false;
};

function capturarFirma(canvasId) {
    const canvas = document.getElementById(canvasId);
    const state  = firmasState[canvasId];
    if (!canvas || !state || !state.hasSignature) return '';
    return canvas.toDataURL("image/png");
}

inicializarFirma('firmaTecnico');
inicializarFirma('firmaReferente');


// ================= NOMBRE DE ARCHIVO PDF =================

function slugify(texto) {
    return (texto || '')
        .toString()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .trim();
}

function construirNombreArchivo(data) {
    const partes = [];
    if (data.ticket) partes.push('Ticket', slugify(data.ticket));
    if (data.organismo) partes.push(slugify(data.organismo));
    if (partes.length === 0) partes.push('Atencion_en_Terreno');
    return partes.filter(Boolean).join('_') + '.pdf';
}

function esperarImagenes(container) {
    const imgs = Array.from(container.querySelectorAll('img'));
    return Promise.all(imgs.map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise(resolve => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
        });
    }));
}


// ================= BOTÓN "CREAR OTRO REGISTRO" =================

function mostrarBotonNuevaAtencion() {
    const btn = document.getElementById('btnNuevaAtencion');
    if (!btn) return;
    btn.style.display = 'inline-flex';
    btn.onclick = function () {
        resetFormAtencion();
        btn.style.display = 'none';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetFormAtencion() {
    const form = document.getElementById('registroForm');
    if (form) form.reset();
    pendientesBody.innerHTML = '';
    actualizarVisibilidadPendientes();
    ['firmaTecnico','firmaReferente'].forEach(id => window.limpiarFirma(id));
    actualizarGrupoA();
    actualizarResuelve();
    Array.from(document.querySelectorAll('#registroForm .input-error, #registroForm .input-valid'))
        .forEach(el => el.classList.remove('input-error', 'input-valid'));
    ['errorRutResponsable','errorEmailUsuario','errorTelefono','errorTecnicoRut','errorReferenteRut']
        .forEach(id => {
            const el = document.getElementById(id);
            if (el) { el.style.display = 'none'; el.textContent = ''; }
        });
}


// ================= GENERAR PDF =================

window.generarPDFAtencion = async function () {
    const g = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    const checked = (id) => { const el = document.getElementById(id); return el ? el.checked : false; };

    const tipoAtencionEl = document.querySelector('input[name="tipoAtencion"]:checked');
    const resuelveEl     = document.querySelector('input[name="resuelve"]:checked');

    const origen = [];
    if (checked('origenEquipo'))     origen.push('Equipo (hardware, SO, software del contrato)');
    if (checked('origenRed'))        origen.push('Red, servidor o aplicación de terceros');
    if (checked('origenPeriferico')) origen.push('Periférico no soportado por el equipo');

    const items = {};
    ['A1','A2','A3','A4','A5','B1','B2','B3','B4','B5','C1','D1','D3','E1','E2','E3','E4','E5','E6'].forEach(codigo => {
        const marcado = document.querySelector(`input[name="item_${codigo}"]:checked`);
        items[codigo] = marcado ? marcado.value : '';
    });

    const pendientes = Array.from(pendientesBody.querySelectorAll('tr')).map(row => ({
        item:      row.querySelector('.pend-item')?.value || '',
        causa:     row.querySelector('.pend-causa')?.value || '',
        informado: row.querySelector('.pend-informado')?.value || '',
        hora:      row.querySelector('.pend-hora')?.value || '',
    }));

    const data = {
        ticket: g('ticket'),
        fecha: g('fecha') ? new Date(g('fecha') + 'T12:00:00').toLocaleDateString('es-CL') : '',
        organismo: g('organismo'),
        establecimiento: g('establecimiento'),
        unidad: g('unidad'),
        direccion: g('direccion'),
        region: g('region'),
        ciudad: g('ciudad'),
        telefono: g('telefono'),
        responsable: g('responsable'),
        rutResponsable: g('rutResponsable'),
        cargoUsuario: g('cargoUsuario'),
        emailUsuario: g('emailUsuario'),
        tipoAtencion: tipoAtencionEl ? tipoAtencionEl.value : '',
        serieEntrante: g('serieEntrante'),
        serieSaliente: g('serieSaliente'),
        modeloEquipo: g('modeloEquipo'),
        horaLlegada: g('horaLlegada'),
        horaInicio: g('horaInicio'),
        horaSolucion: g('horaSolucion'),
        fallaDiagnostico: g('fallaDiagnostico'),
        origen,
        resuelve: resuelveEl ? resuelveEl.value : '',
        resolutorNombre: g('resolutorNombre'),
        resolutorHora: g('resolutorHora'),
        items,
        pendientes,
        observacionesTecnico: g('observacionesTecnico'),
        ticketCerrado: checked('ticketCerrado'),
        reporteAdjunto: checked('reporteAdjunto'),
        tecnicoNombre: g('tecnicoNombre'),
        tecnicoRut: g('tecnicoRut'),
        firmaTecnico: capturarFirma('firmaTecnico'),
        referenteNombre: g('referenteNombre'),
        referenteRut: g('referenteRut'),
        referenteCargo: g('referenteCargo'),
        firmaReferente: capturarFirma('firmaReferente'),
    };

    const contenido = generarContenidoAtencion(data);

    // IMPORTANTE: html2pdf.js clona el elemento que se le pasa (tempDiv) y lo
    // inserta dentro de SU PROPIO contenedor interno oculto para capturarlo.
    // Si tempDiv tiene "position: fixed/absolute" en su propio estilo, esa
    // propiedad se copia al clon, y dentro del contenedor de html2pdf el
    // contenido "se sale" del flujo normal y no le da tamaño real a ese
    // contenedor -> html2canvas captura un lienzo vacío (PDF en blanco),
    // sin lanzar ningún error. Por eso el posicionamiento "fixed" para
    // ocultarlo de la vista va en un WRAPPER externo (que nunca se clona),
    // y tempDiv (lo que sí se clona) se deja con posición normal (static).
    // ANCHO DEL CONTENIDO: debe coincidir con el ancho IMPRIMIBLE de la
    // página (ancho de página A4 menos los márgenes que se configuran más
    // abajo en jsPDF), no con el ancho total de la hoja. html2pdf.js arma
    // internamente un contenedor oculto exactamente de ese ancho imprimible
    // y lo recorta (overflow:hidden) — si nuestro contenido es más ancho
    // (ej. usábamos 210mm, el ancho TOTAL de la hoja, en vez del imprimible),
    // el sobrante de la derecha se recorta silenciosamente. Por eso se
    // calcula aquí a partir del mismo valor de margen usado en el PDF.
    const anchoPaginaMM  = 210; // A4 portrait
    const margenPdfMM    = 8;
    const anchoImprimibleMM = anchoPaginaMM - (margenPdfMM * 2); // 194mm

    const wrapper = document.createElement("div");
    Object.assign(wrapper.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        zIndex: '9999',
        background: 'white',
        width: anchoImprimibleMM + 'mm',   // mismo ancho que tempDiv: evita que el "auto"
        maxWidth: 'none'                   // se achique en ventanas/pantallas angostas y recorte el contenido
    });

    const tempDiv = document.createElement("div");
    tempDiv.innerHTML        = contenido;
    tempDiv.style.width      = anchoImprimibleMM + "mm";
    tempDiv.style.background = "white";
    tempDiv.style.padding    = "10px";

    wrapper.appendChild(tempDiv);
    document.body.appendChild(wrapper);

    const overlay = document.createElement('div');
    overlay.id = 'pdfOverlay';
    Object.assign(overlay.style, {
        position: 'fixed', top: '0', left: '0',
        width: '100%', height: '100%',
        background: 'rgba(255,255,255,0.98)',
        zIndex: '10000', display: 'flex',
        alignItems: 'center', justifyContent: 'center'
    });
    overlay.innerHTML = '<div style="background:#fff;padding:16px 24px;border-radius:8px;font-family:Arial;border:1px solid #ddd;box-shadow:0 2px 10px rgba(0,0,0,0.15)">Generando PDF, por favor espere...</div>';
    document.body.appendChild(overlay);

    await new Promise(resolve => setTimeout(resolve, 300));
    await esperarImagenes(tempDiv);
    await new Promise(resolve => setTimeout(resolve, 200));

    // html2canvas clona la página completa dentro de un iframe oculto cuyo
    // tamaño usa por defecto el viewport actual del navegador (window.innerWidth
    // / innerHeight). Si esa ventana es más angosta/baja que el contenido real
    // del formulario (muy común en notebooks o con la ventana no maximizada),
    // el contenido se recorta por la derecha y por abajo al capturarlo.
    // Por eso se fuerza explícitamente el tamaño de la "ventana" de captura al
    // tamaño real del contenido, con margen de sobra.
    const anchoCaptura = Math.ceil(wrapper.scrollWidth) + 2;
    const altoCaptura   = Math.ceil(wrapper.scrollHeight) + 2;

    try {
        await html2pdf().set({
            margin: 8,
            filename: construirNombreArchivo(data),
            html2canvas: {
                scale: 2,
                backgroundColor: "#ffffff",
                useCORS: true,
                scrollX: 0,
                scrollY: 0,
                windowWidth: anchoCaptura,
                windowHeight: altoCaptura
            },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: true },
            pagebreak: { mode: ['css', 'legacy'] }
        }).from(tempDiv).save();
        mostrarBotonNuevaAtencion();
    } catch (err) {
        console.error('Error creando PDF:', err);
        alert('Ocurrió un problema generando el PDF. Intente nuevamente.');
    } finally {
        try { if (document.body.contains(wrapper)) document.body.removeChild(wrapper); } catch(e){}
        try { if (document.body.contains(overlay)) document.body.removeChild(overlay); } catch(e){}
    }
};


// ================= VALIDACIONES (reutiliza validaciones.js) =================

activarValidacionRut("rutResponsable", "errorRutResponsable");
activarValidacionEmail("emailUsuario", "errorEmailUsuario");
activarValidacionTelefono("telefono", "errorTelefono");
activarValidacionRut("tecnicoRut", "errorTecnicoRut");
activarValidacionRut("referenteRut", "errorReferenteRut");
activarAutocompleteUnidad("unidad");

});