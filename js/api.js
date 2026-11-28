/* =========================================================
api.js · Capa única de comunicación con el backend FastAPI
====================================================== */

const API = (() => {

    async function request(url, options = {}) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), CONFIG.TIMEOUT_MS);
        try {
            const res = await fetch(url, { ...options, signal: ctrl.signal });
            const texto = await res.text();

            let data = null;
            try { data = texto ? JSON.parse(texto) : null; }
            catch { throw new Error(`El backend respondió algo que no es JSON (HTTP ${res.status}).`); }

            if (!res.ok) {
                const detalle = data?.detail || data?.message || `HTTP ${res.status}`;
                throw new Error(typeof detalle === "string" ? detalle : JSON.stringify(detalle));
            }
            return data;
        } catch (err) {
            if (err.name === "AbortError") throw new Error("El backend tardó demasiado en responder.");
            if (err instanceof TypeError) throw new Error("No se pudo conectar con el backend. ¿Está corriendo uvicorn en " + CONFIG.API_BASE + "?");
            throw err;
        } finally {
            clearTimeout(t);
        }
    }

    const postJSON = (url, body) => request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    const postForm = (url, formData) => request(url, { method: "POST", body: formData });

    async function conFallback(fn, mockKey) {
        try {
            const data = await fn();
            App.setBackend(true);
            return { data, demo: false };
        } catch (err) {
            App.setBackend(false);
            if (!CONFIG.AUTO_MOCK) throw err;
            await new Promise(r => setTimeout(r, 700)); // simula latencia
            return { data: structuredClone(MOCKS[mockKey]), demo: true, motivo: err.message };
        }
    }

    function talento({ experiencia, puesto_objetivo, archivo }) {
        return conFallback(() => {
            const fd = new FormData();
            fd.append("experiencia", experiencia);
            fd.append("puesto_objetivo", puesto_objetivo);
            if (archivo) fd.append("archivo", archivo, archivo.name);
            return postForm(CONFIG.url("talento"), fd);
        }, "talento");
    }

    function pyme(payload) {
        return conFallback(() => postJSON(CONFIG.url("pyme"), payload), "pyme");
    }

    function match(perfil, vacante) {
        return conFallback(() => postJSON(CONFIG.url("match"), { perfil, vacante }), "match");
    }

    async function health() {
        try {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 2500);
            const res = await fetch(CONFIG.url("health"), { signal: ctrl.signal });
            clearTimeout(t);
            return res.ok;
        } catch { return false; }
    }

    return { talento, pyme, match, health };
})();
