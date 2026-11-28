import os
import unicodedata
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

app = FastAPI(title="ChambaSegura Pyme API", version="1.0.0")

# CORS abierto para funcionar tanto desde file:// como desde Live Server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =====================================================================
# 1. CLIENTE DE GEMINI
# =====================================================================
GEMINI_MODEL = "gemini-3.8-flash"

try:
    client = genai.Client()
    print("✅ Cliente de Gemini inicializado correctamente.")
except Exception as e:
    print(f"⚠️ No se pudo inicializar Gemini. Configura GEMINI_API_KEY antes de iniciar. Error: {e}")
    client = None

# =====================================================================
# 2. CARGA DEL DATASET OFICIAL MTPE (2012-2024)
# =====================================================================
DATASET_PATH = "Dataset__Noti_AT_Mort_SAT_0 (1).csv"
df_sst: Optional[pd.DataFrame] = None
ACTIVIDADES_OFICIALES: List[str] = [
    "ACTIVIDADES DE ALOJAMIENTO Y DE SERVICIO DE COMIDAS",
    "CONSTRUCCION",
    "INDUSTRIAS MANUFACTURERAS",
    "TRANSPORTE Y ALMACENAMIENTO",
    "COMERCIO AL POR MAYOR Y AL POR MENOR",
    "AGRICULTURA, GANADERIA, SILVICULTURA Y PESCA",
]


def normalizar_texto(texto: Any) -> str:
    """Elimina tildes, espacios extra y pasa a mayúsculas para búsquedas seguras."""
    if texto is None or (isinstance(texto, float) and pd.isna(texto)):
        return ""
    s = str(texto).strip().upper()
    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if not unicodedata.combining(c))


if os.path.exists(DATASET_PATH):
    try:
        # Detectar automáticamente la fila real de encabezados separados por '|'
        header_row = 0
        with open(DATASET_PATH, "r", encoding="latin-1", errors="ignore") as f:
            for i, line in enumerate(f):
                cols = [c.strip() for c in line.split("|") if c.strip()]
                if len(cols) >= 4:
                    header_row = i
                    break

        df_sst = pd.read_csv(
            DATASET_PATH,
            sep="|",
            encoding="latin-1",
            skiprows=header_row,
            on_bad_lines="skip",
        )
        df_sst.columns = [c.strip().upper() for c in df_sst.columns]

        # Normalizar nombres de columnas clave
        for col in list(df_sst.columns):
            col_norm = normalizar_texto(col)
            if "ACTIVIDAD" in col_norm:
                df_sst.rename(columns={col: "ACTIVIDAD_ECONÓMICA"}, inplace=True)
            elif "REGI" in col_norm or "DEPARTAMENTO" in col_norm:
                df_sst.rename(columns={col: "REGIÓN"}, inplace=True)
            elif "FORMA" in col_norm:
                df_sst.rename(columns={col: "FORMA"}, inplace=True)
            elif "AGENTE" in col_norm:
                df_sst.rename(columns={col: "AGENTE_CAUSANTE"}, inplace=True)

        # Columnas auxiliares normalizadas (sin tildes) para filtrado infalible
        if "ACTIVIDAD_ECONÓMICA" in df_sst.columns:
            df_sst["_ACT_NORM"] = df_sst["ACTIVIDAD_ECONÓMICA"].apply(normalizar_texto)
            unicas = [
                str(x).strip()
                for x in df_sst["ACTIVIDAD_ECONÓMICA"].dropna().unique().tolist()
                if str(x).strip()
            ]
            if unicas:
                ACTIVIDADES_OFICIALES = sorted(unicas)

        if "REGIÓN" in df_sst.columns:
            df_sst["_REG_NORM"] = df_sst["REGIÓN"].apply(normalizar_texto)

        print(f"✅ MTPE cargado (cabecera en fila {header_row + 1}, sep='|', latin-1)")
        print(f"   -> Columnas: {[c for c in df_sst.columns if not c.startswith('_')]}")
        print(f"   -> Total registros: {len(df_sst)}")
    except Exception as e:
        print(f"❌ Error al leer el CSV: {e}")
        df_sst = None
else:
    print(f"⚠️ Archivo '{DATASET_PATH}' no encontrado en la carpeta actual.")

# =====================================================================
# 3. CONTRATO DE DATOS (Modelos Pydantic)
# =====================================================================


class CursoRecomendado(BaseModel):
    nombre: str = Field(description="Nombre del curso gratuito sugerido")
    plataforma: str = Field(description="Google Actívate, Cisco NetAcad o IBM SkillsBuild")
    url: str = Field(description="URL oficial y válida de la plataforma")


class PerfilTalentoOutput(BaseModel):
    resumen_experiencia: str = Field(description="Resumen profesional estandarizado")
    habilidades_actuales: List[str] = Field(description="De 3 a 5 habilidades técnicas o blandas")
    puesto_objetivo: str = Field(description="Nombre estandarizado del puesto objetivo")
    brechas: List[str] = Field(description="Brechas frente al mercado laboral formal")
    cursos_recomendados: List[CursoRecomendado] = Field(description="De 2 a 3 micro-cursos gratuitos")


class VacanteFormalOutput(BaseModel):
    puesto: str = Field(description="Nombre formalizado del puesto")
    actividad_oficial: str = Field(description="Actividad económica exacta de la lista MTPE provista")
    requisitos: List[str] = Field(description="Requisitos clave del puesto")
    observaciones: Optional[str] = Field(default=None, description="Observaciones o alertas SST iniciales")


class CierreMatchOutput(BaseModel):
    porcentaje_match: float = Field(description="Compatibilidad entre 0 y 100")
    habilidades_coincidentes: List[str] = Field(description="Habilidades que coinciden con la vacante")
    brechas_detectadas: List[str] = Field(description="Habilidades faltantes a capacitar")
    paquete_contratacion: str = Field(
        description="Paquete de contratación formal y Compromiso de Inducción SST en texto plano legible"
    )


def extraer_pydantic(response: Any, schema_cls: Any) -> Any:
    """Extrae el objeto Pydantic de forma segura aunque response.parsed sea None."""
    if getattr(response, "parsed", None) is not None:
        return response.parsed
    if getattr(response, "text", None):
        return schema_cls.model_validate_json(response.text)
    raise ValueError("Gemini devolvió una respuesta vacía.")


# =====================================================================
# 4. ENDPOINTS DE LA API
# =====================================================================


@app.get("/")
def root():
    return {
        "app": "ChambaSegura Pyme API",
        "status": "running",
        "instruccion": "Esta es la API. Abre index.html en tu navegador para usar la interfaz.",
    }


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "database_loaded": df_sst is not None,
        "gemini_ready": client is not None,
        "registros_mtpe": int(len(df_sst)) if df_sst is not None else 0,
    }


# --- PESTAÑA 1: AGENTE TRADUCTOR DE TALENTO ---
@app.post("/api/talento", response_model=PerfilTalentoOutput)
async def procesar_talento(
    experiencia: str = Form(...),
    puesto_objetivo: str = Form(...),
    archivo: Optional[UploadFile] = File(None),
):
    if not client:
        raise HTTPException(
            status_code=500,
            detail="Gemini API no configurada. Define GEMINI_API_KEY en tu terminal.",
        )

    partes: List[Any] = [
        f"Experiencia declarada: {experiencia}\nPuesto objetivo: {puesto_objetivo}"
    ]

    if archivo and archivo.filename:
        try:
            bytes_archivo = await archivo.read()
            if bytes_archivo:
                mime = archivo.content_type or "application/octet-stream"
                partes.append(types.Part.from_bytes(data=bytes_archivo, mime_type=mime))
        except Exception as e:
            print(f"⚠️ No se pudo leer el archivo adjunto '{archivo.filename}': {e}")

    prompt_sistema = (
        "Eres el Agente Traductor de Talento de ChambaSegura Pyme, orientador laboral experto en el mercado peruano. "
        "Transforma descripciones informales, audios o CVs en un perfil técnico estandarizado. "
        "Extrae habilidades duras y blandas reales, define el puesto objetivo, detecta brechas frente al mercado formal "
        "y sugiere de 2 a 3 micro-cursos gratuitos verificados de Google Actívate (https://grow.google/intl/es/courses-and-tools/), "
        "IBM SkillsBuild (https://skillsbuild.org/) o Cisco NetAcad (https://www.netacad.com/)."
    )

    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=partes,
            config=types.GenerateContentConfig(
                system_instruction=prompt_sistema,
                response_mime_type="application/json",
                response_schema=PerfilTalentoOutput,
                temperature=0.2,
            ),
        )
        return extraer_pydantic(response, PerfilTalentoOutput)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en Agente de Talento: {str(e)}")


# --- PESTAÑA 2: AGENTE AUDITOR SST PYME ---
@app.post("/api/pyme")
async def procesar_pyme(payload: Dict[str, Any]):
    if not client:
        raise HTTPException(
            status_code=500,
            detail="Gemini API no configurada. Define GEMINI_API_KEY en tu terminal.",
        )

    descripcion = str(payload.get("descripcion") or "").strip()
    if not descripcion:
        raise HTTPException(status_code=400, detail="La descripción de la vacante es obligatoria.")

    region_raw = payload.get("region")
    region = str(region_raw).strip() if region_raw else ""
    distrito_raw = payload.get("distrito")
    distrito = str(distrito_raw).strip() if distrito_raw else None
    n_trabajadores = payload.get("n_trabajadores")

    lista_actividades = "\n".join(f"- {act}" for act in ACTIVIDADES_OFICIALES)
    prompt_sistema = (
        "Eres el Agente Auditor SST de ChambaSegura Pyme (Ley N° 29783 de Perú). "
        "Formaliza la vacante descrita y elige EXACTAMENTE UNA actividad económica de esta lista oficial del MTPE "
        "(copia el texto exacto sin modificarlo):\n"
        f"{lista_actividades}"
    )

    try:
        clasificacion_res = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=f"Descripción del puesto y negocio: {descripcion}",
            config=types.GenerateContentConfig(
                system_instruction=prompt_sistema,
                response_mime_type="application/json",
                response_schema=VacanteFormalOutput,
                temperature=0.1,
            ),
        )
        vacante_info: VacanteFormalOutput = extraer_pydantic(clasificacion_res, VacanteFormalOutput)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error clasificando la vacante: {str(e)}")

    # Consulta real en Pandas con normalización de texto (sin tildes)
    actividad_detectada = vacante_info.actividad_oficial
    alcance = region.upper() if region else "NACIONAL"

    datos_riesgo: Dict[str, Any] = {
        "actividad_oficial": actividad_detectada,
        "alcance": alcance,
        "accidentes_mortales_notificados": 0,
        "total_nacional_sector": 0,
        "principales_formas_accidente": {},
        "principales_agentes_causantes": {},
        "nota_metodologica": "Conteos de notificaciones de accidentes mortales MTPE (2012-2024). No representan tasas de incidencia.",
    }

    if df_sst is not None and "_ACT_NORM" in df_sst.columns:
        try:
            act_norm = normalizar_texto(actividad_detectada)
            filtro_sector = df_sst["_ACT_NORM"].str.contains(act_norm, na=False, regex=False)
            df_sector = df_sst[filtro_sector]
            datos_riesgo["total_nacional_sector"] = int(len(df_sector))

            if region and "_REG_NORM" in df_sst.columns:
                reg_norm = normalizar_texto(region)
                filtro_region = df_sector["_REG_NORM"].str.contains(reg_norm, na=False, regex=False)
                df_filtrado = df_sector[filtro_region]
            else:
                df_filtrado = df_sector

            datos_riesgo["accidentes_mortales_notificados"] = int(len(df_filtrado))

            # Si en la región hay registros, mostramos el detalle regional; si hay 0, mostramos el del sector nacional
            df_detalle = df_filtrado if len(df_filtrado) > 0 else df_sector

            if len(df_detalle) > 0:
                if "FORMA" in df_detalle.columns:
                    formas_raw = df_detalle["FORMA"].dropna().astype(str).str.strip()
                    formas_raw = formas_raw[formas_raw != ""]
                    datos_riesgo["principales_formas_accidente"] = {
                        str(k): int(v) for k, v in formas_raw.value_counts().head(5).items()
                    }
                if "AGENTE_CAUSANTE" in df_detalle.columns:
                    agentes_raw = df_detalle["AGENTE_CAUSANTE"].dropna().astype(str).str.strip()
                    agentes_raw = agentes_raw[agentes_raw != ""]
                    datos_riesgo["principales_agentes_causantes"] = {
                        str(k): int(v) for k, v in agentes_raw.value_counts().head(5).items()
                    }
        except Exception as e:
            print(f"⚠️ Error consultando Pandas: {e}")

    # Generar Guía de Inducción SST con base en los riesgos reales detectados
    formas_txt = ", ".join(datos_riesgo["principales_formas_accidente"].keys()) or "riesgos generales del puesto"
    agentes_txt = ", ".join(datos_riesgo["principales_agentes_causantes"].keys()) or "equipos y entorno de trabajo"

    prompt_guia = (
        f"Genera una lista numerada del 1 al 6 con pautas prácticas de Inducción SST previa al primer turno "
        f"para el puesto '{vacante_info.puesto}' en el sector '{actividad_detectada}' (alcance: {alcance}).\n"
        f"Accidentes mortales notificados en ese alcance: {datos_riesgo['accidentes_mortales_notificados']} "
        f"(total nacional del sector: {datos_riesgo['total_nacional_sector']}).\n"
        f"Principales formas de accidente registradas: {formas_txt}.\n"
        f"Principales agentes causantes: {agentes_txt}.\n"
        "Devuelve solo las 6 líneas numeradas, directas y sin texto introductorio."
    )

    try:
        guia_res = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt_guia,
            config=types.GenerateContentConfig(
                system_instruction="Eres un prevencionista de riesgos laborales certificado bajo la Ley N° 29783 de Perú.",
                temperature=0.3,
            ),
        )
        guia_texto = (guia_res.text or "").strip()
    except Exception:
        guia_texto = (
            "1. Realizar inducción SST documentada antes del primer turno.\n"
            "2. Entregar y verificar el uso obligatorio de EPP adecuado al puesto.\n"
            "3. Mantener orden, limpieza y señalización de zonas de riesgo.\n"
            "4. Capacitar en uso de extintor y rutas de evacuación.\n"
            "5. Verificar botiquín y protocolo de emergencias.\n"
            "6. Firmar registro de inducción por empleador y trabajador."
        )

    return {
        "vacante": {
            "puesto": vacante_info.puesto,
            "actividad_oficial": vacante_info.actividad_oficial,
            "distrito": distrito,
            "region": alcance if region else None,
            "n_trabajadores": n_trabajadores,
            "requisitos": vacante_info.requisitos,
            "observaciones": vacante_info.observaciones,
        },
        "riesgos_mtpe": datos_riesgo,
        "guia_induccion": guia_texto,
    }


# --- PESTAÑA 3: AGENTE DE CIERRE Y MATCH ---
@app.post("/api/match", response_model=CierreMatchOutput)
async def procesar_match(payload: Dict[str, Any]):
    if not client:
        raise HTTPException(
            status_code=500,
            detail="Gemini API no configurada. Define GEMINI_API_KEY en tu terminal.",
        )

    perfil = payload.get("perfil") or {}
    vacante_wrapper = payload.get("vacante") or {}
    vacante = vacante_wrapper.get("vacante") or {}
    riesgos = vacante_wrapper.get("riesgos_mtpe") or {}

    habilidades_cand = perfil.get("habilidades_actuales") or []
    requisitos_vac = vacante.get("requisitos") or []
    brechas_cand = perfil.get("brechas") or []

    prompt_cierre = (
        "Cruza el siguiente perfil de candidato con la vacante auditada:\n\n"
        "--- CANDIDATO ---\n"
        f"Puesto objetivo: {perfil.get('puesto_objetivo', 'No especificado')}\n"
        f"Resumen: {perfil.get('resumen_experiencia', 'No especificado')}\n"
        f"Habilidades: {', '.join(habilidades_cand) or 'Ninguna'}\n"
        f"Brechas previas: {', '.join(brechas_cand) or 'Ninguna'}\n\n"
        "--- VACANTE AUDITADA ---\n"
        f"Puesto: {vacante.get('puesto', 'No especificado')}\n"
        f"Actividad oficial MTPE: {vacante.get('actividad_oficial', 'No especificada')}\n"
        f"Región: {vacante.get('region', 'Nacional')}\n"
        f"Requisitos: {', '.join(requisitos_vac) or 'Ninguno'}\n"
        f"Accidentes mortales notificados en alcance: {riesgos.get('accidentes_mortales_notificados', 0)}\n"
        f"Guía SST sugerida:\n{vacante_wrapper.get('guia_induccion', '')}"
    )

    prompt_sistema = (
        "Eres el Agente de Cierre Formal de ChambaSegura Pyme, asesor laboral y SST para PYMES peruanas. "
        "Calcula un porcentaje de compatibilidad realista (0 a 100), lista habilidades coincidentes y brechas a cubrir, "
        "y redacta en 'paquete_contratacion' un documento limpio en texto plano (sin markdown) con estas secciones:\n"
        "1. PAQUETE DE CONTRATACIÓN — ChambaSegura Pyme\n"
        "2. RESUMEN DEL CANDIDATO Y COMPATIBILIDAD\n"
        "3. PLAN DE CIERRE DE BRECHAS\n"
        "4. COMPROMISO MUTUO DE INDUCCIÓN SST (Ley N° 29783) con firma del empleador y del trabajador."
    )

    try:
        match_res = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt_cierre,
            config=types.GenerateContentConfig(
                system_instruction=prompt_sistema,
                response_mime_type="application/json",
                response_schema=CierreMatchOutput,
                temperature=0.3,
            ),
        )
        return extraer_pydantic(match_res, CierreMatchOutput)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error calculando el match: {str(e)}")
