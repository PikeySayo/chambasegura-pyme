/* =========================================================
   mocks.js · Respuestas de ejemplo que replican EXACTAMENTE
   el contrato JSON acordado con el backend.
   ========================================================= */

const MOCKS = {

    talento: {
        resumen_experiencia:
            "Auxiliar de almacén y despacho con 2 años de experiencia interna en recepción de mercadería, conteo de stock, armado de pedidos y atención directa al cliente en punto de recojo. Maneja cobros digitales (Yape/Plin).",
        habilidades_actuales: ["Inventario", "Atención al cliente", "Cobros digitales"],
        puesto_objetivo: "Asistente de Logística",
        brechas: ["Excel básico", "Gestión de guías de remisión"],
        cursos_recomendados: [
            {
                nombre: "Fundamentos de hojas de cálculo",
                plataforma: "Google Actívate",
                url: "https://grow.google/intl/es/courses-and-tools/"
            },
            {
                nombre: "Introducción a la cadena de suministro",
                plataforma: "IBM SkillsBuild",
                url: "https://skillsbuild.org/"
            },
            {
                nombre: "Habilidades digitales para el trabajo",
                plataforma: "Cisco NetAcad",
                url: "https://www.netacad.com/"
            }
        ]
    },

    pyme: {
        vacante: {
            puesto: "Cocinero",
            actividad_oficial: "ACTIVIDADES DE ALOJAMIENTO Y DE SERVICIO DE COMIDAS",
            distrito: null,
            region: "AREQUIPA",
            n_trabajadores: null,
            requisitos: ["Experiencia en cocina"],
            observaciones: null
        },
        riesgos_mtpe: {
            actividad_oficial: "ACTIVIDADES DE ALOJAMIENTO Y DE SERVICIO DE COMIDAS",
            alcance: "AREQUIPA",
            accidentes_mortales_notificados: 3,
            total_nacional_sector: 42,
            principales_formas_accidente: { "CAIDA DE PERSONAS": 2, "CONTACTO CON FUEGO": 1 },
            principales_agentes_causantes: { "PISOS": 2, "COCINAS / HORNOS": 1 },
            nota_metodologica:
                "Conteos de notificaciones MTPE de accidentes mortales 2012-2024. No son tasas de incidencia."
        },
        guia_induccion:
            "1. Mantén los pisos secos y señaliza derrames de inmediato.\n2. Usa calzado antideslizante en toda el área de cocina.\n3. Revisa válvulas y mangueras de gas al abrir y cerrar turno.\n4. Ten extintor PQS vigente y accesible, y capacita en su uso.\n5. Protocolo de quemaduras y botiquín visible y abastecido.\n6. Registro de inducción firmado antes del primer turno."
    },

    match: {
        porcentaje_match: 75.0,
        habilidades_coincidentes: ["Inventario", "Atención al cliente"],
        brechas_detectadas: ["Excel básico"],
        paquete_contratacion:
            "PAQUETE DE CONTRATACIÓN — ChambaSegura Pyme\n" +
            "=============================================\n\n" +
            "CANDIDATO\n" +
            "Auxiliar de almacén y despacho con 2 años de experiencia interna en recepción de mercadería, " +
            "conteo de stock, armado de pedidos y atención directa al cliente. Maneja cobros digitales.\n" +
            "Habilidades verificadas: Inventario · Atención al cliente · Cobros digitales\n\n" +
            "VACANTE\n" +
            "Puesto: Cocinero\n" +
            "Actividad oficial: ACTIVIDADES DE ALOJAMIENTO Y DE SERVICIO DE COMIDAS\n" +
            "Región: AREQUIPA\n\n" +
            "COMPATIBILIDAD: 75%\n" +
            "Brecha a cubrir: Excel básico (curso sugerido: Google Actívate, 4 h)\n\n" +
            "COMPROMISO DE INDUCCIÓN SST\n" +
            "La empresa se compromete a brindar la inducción en seguridad y salud en el trabajo " +
            "antes del primer turno, cubriendo los riesgos prioritarios del sector: caídas por pisos " +
            "húmedos y contacto con fuego. Registro de inducción firmado por ambas partes."
    }
};
