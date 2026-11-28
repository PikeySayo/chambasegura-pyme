/* =========================================================
   app.js · Estado global, navegación por pestañas y eventos
   ========================================================= */

const App = (() => {
    const { $, $$, toast, busy, estado } = UI;

    let dataTalento = null;   // PerfilCandidato
    let dataPyme = null;   // VacanteSegura
    let dataMatch = null;   // ResultadoMatch
    let archivo = null;   // File opcional

    const ORDEN = ["talento", "pyme", "match"];

    function irA(vista) {
        $$(".tab").forEach(t => {
            const on = t.dataset.view === vista;
            t.classList.toggle("is-active", on);
            t.setAttribute("aria-selected", on ? "true" : "false");
        });
        $$(".view").forEach(v => {
            const on = v.id === `view-${vista}`;
            v.hidden = !on;
            v.classList.toggle("is-active", on);
        });
        $("#progressBar").style.width = ((ORDEN.indexOf(vista) + 1) / 3 * 100) + "%";
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function marcarCompletada(vista) {
        $(`#tab-${vista}`)?.classList.add("is-done");
    }

    function setBackend(conectado) {
        const b = $("#backendBadge"), t = $("#backendBadgeText");
        b.classList.remove("badge--idle", "badge--on", "badge--off");
        b.classList.add(conectado ? "badge--on" : "badge--off");
        t.textContent = conectado ? "Backend conectado" : "Modo demo";
    }

    function refrescarChecklist() {
        const t = !!dataTalento, p = !!dataPyme;

        $("#checkTalento").classList.toggle("is-ok", t);
        $("#checkTalento .check__state").textContent = t ? "●" : "○";
        $("#checkTalentoDetail").textContent = t
            ? `${dataTalento.puesto_objetivo || "Perfil"} · ${(dataTalento.habilidades_actuales || []).length} habilidades`
            : "Pendiente — completa la Pestaña 1";

        $("#checkPyme").classList.toggle("is-ok", p);
        $("#checkPyme .check__state").textContent = p ? "●" : "○";
        $("#checkPymeDetail").textContent = p
            ? `${dataPyme.vacante?.puesto || "Vacante"} · ${dataPyme.vacante?.region || "sin región"}`
            : "Pendiente — completa la Pestaña 2";

        $("#btnMatch").disabled = !(t && p);
    }

    async function enviarTalento(e) {
        e?.preventDefault();
        const experiencia = $("#talentoExperiencia").value.trim();
        const puesto = $("#talentoPuesto").value.trim();

        if (experiencia.length < 15 && !archivo) {
            return toast("Describe tu experiencia con un poco más de detalle (o sube un audio).", "err");
        }
        if (!puesto) return toast("Indica el puesto al que postulas.", "err");

        const btn = $("#btnTalento");
        busy(btn, true); estado("Talento", "loading");

        try {
            const { data, demo, motivo } = await API.talento({
                experiencia, puesto_objetivo: puesto, archivo
            });
            dataTalento = data;
            UI.renderTalento(data, demo);
            marcarCompletada("talento");
            refrescarChecklist();
            toast(demo ? "Modo demo: " + motivo : "Perfil analizado correctamente.", demo ? "warn" : "ok");
        } catch (err) {
            estado("Talento", "empty");
            toast(err.message, "err");
        } finally {
            busy(btn, false);
        }
    }

    async function enviarPyme(e) {
        e?.preventDefault();
        const descripcion = $("#pymeDescripcion").value.trim();
        if (descripcion.length < 10) return toast("Describe el puesto y tu negocio.", "err");

        const payload = {
            descripcion,
            distrito: $("#pymeDistrito").value.trim() || null,
            region: $("#pymeRegion").value.trim() || null,
            n_trabajadores: $("#pymeTrabajadores").value ? Number($("#pymeTrabajadores").value) : null
        };

        const btn = $("#btnPyme");
        busy(btn, true); estado("Pyme", "loading");

        try {
            const { data, demo, motivo } = await API.pyme(payload);
            dataPyme = data;
            UI.renderPyme(data, demo);
            marcarCompletada("pyme");
            refrescarChecklist();
            toast(demo ? "Modo demo: " + motivo : "Vacante auditada correctamente.", demo ? "warn" : "ok");
        } catch (err) {
            estado("Pyme", "empty");
            toast(err.message, "err");
        } finally {
            busy(btn, false);
        }
    }

    async function enviarMatch() {
        if (!dataTalento || !dataPyme) return toast("Faltan el perfil o la vacante.", "err");

        const btn = $("#btnMatch");
        busy(btn, true); estado("Match", "loading");

        try {
            const { data, demo, motivo } = await API.match(dataTalento, dataPyme);
            dataMatch = data;
            UI.renderMatch(data, demo);
            marcarCompletada("match");
            toast(demo ? "Modo demo: " + motivo : "Match calculado.", demo ? "warn" : "ok");
        } catch (err) {
            estado("Match", "empty");
            toast(err.message, "err");
        } finally {
            busy(btn, false);
        }
    }

    function cargarEjemplo(cual) {
        if (cual === "talento" || cual === "match") {
            $("#talentoExperiencia").value = "He trabajado 2 años en un almacén en Ate. Recibía la mercadería, la contaba, armaba los pedidos y atendía a los clientes que venían a recoger. También cobraba por Yape y Plin.";
            $("#talentoPuesto").value = "Asistente de Logística";
        }
        if (cual === "pyme" || cual === "match") {
            $("#pymeDescripcion").value = "Necesito un cocinero para mi pollería en Arequipa. Que sepa manejar la brasa y tenga experiencia en cocina.";
            $("#pymeRegion").value = "Arequipa";
            $("#pymeDistrito").value = "Cayma";
            $("#pymeTrabajadores").value = 6;
        }
        if (cual === "match") {
            dataTalento = structuredClone(MOCKS.talento);
            dataPyme = structuredClone(MOCKS.pyme);
            UI.renderTalento(dataTalento, true);
            UI.renderPyme(dataPyme, true);
            marcarCompletada("talento"); marcarCompletada("pyme");
            refrescarChecklist();
            toast("Ejemplo completo cargado. Ya puedes calcular el match.", "ok");
        } else {
            toast("Datos de ejemplo cargados en el formulario.", "ok");
        }
    }

    function cablearArchivo() {
        const input = $("#talentoArchivo"), zona = $("#dropzone");

        input.addEventListener("change", () => setArchivo(input.files[0]));

        ["dragenter", "dragover"].forEach(ev =>
            zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add("is-over"); }));
        ["dragleave", "drop"].forEach(ev =>
            zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove("is-over"); }));
        zona.addEventListener("drop", e => setArchivo(e.dataTransfer.files[0]));

        $("#archivoQuitar").addEventListener("click", () => setArchivo(null));
    }

    function setArchivo(f) {
        if (f && f.size > 25 * 1024 * 1024) return toast("El archivo supera los 25 MB.", "err");
        archivo = f || null;
        const info = $("#archivoInfo");
        if (archivo) {
            $("#archivoNombre").textContent = `${archivo.name} · ${(archivo.size / 1024 / 1024).toFixed(2)} MB`;
            info.hidden = false;
        } else {
            $("#talentoArchivo").value = "";
            info.hidden = true;
        }
    }

    function cablearTema() {
        const guardado = localStorage.getItem("cs-theme");
        if (guardado) document.documentElement.setAttribute("data-theme", guardado);
        $("#themeToggle").addEventListener("click", () => {
            const nuevo = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
            document.documentElement.setAttribute("data-theme", nuevo);
            localStorage.setItem("cs-theme", nuevo);
        });
    }

    let iniciado = false;

    function init() {
        if (iniciado) return;
        iniciado = true;

        $("#footApi").textContent = CONFIG.API_BASE.replace(/^https?:\/\//, "");

        $$(".tab").forEach(t => t.addEventListener("click", () => irA(t.dataset.view)));
        $$("[data-goto]").forEach(b => b.addEventListener("click", () => irA(b.dataset.goto)));
        $$("[data-demo]").forEach(b => b.addEventListener("click", () => cargarEjemplo(b.dataset.demo)));

        $("#formTalento").addEventListener("submit", enviarTalento);
        $("#formPyme").addEventListener("submit", enviarPyme);
        $("#btnMatch").addEventListener("click", enviarMatch);

        cablearArchivo();
        cablearTema();
        refrescarChecklist();

        API.health().then(setBackend);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    return {
        setBackend,
        get talento() { return dataTalento; },
        get pyme() { return dataPyme; },
        get match() { return dataMatch; }
    };
})();
