const CONFIG = {
    API_BASE: "http://127.0.0.1:8000",
    ENDPOINTS: {
    talento: "/api/talento",
    pyme:    "/api/pyme",
    match:   "/api/match",
    health:  "/health"
    },
    TIMEOUT_MS: 45000,
  AUTO_MOCK: false, // Ponlo en false para usar tu backend de Python real
    GEMINI_ENTERPRISE_URL: "https://vertexaisearch.cloud.google.com/home/cid/1a475439-44f7-46a4-a789-7fafff2afe98?hl=es_419&_gl=1*1ki1o16*_ga*MTU3Mjc3MDc1Ni4xNzk1ODExMDA5*_ga_WH2QY8WWF5*czE3OTU4ODcxMTQkbzckZzEkdDE3OTU4ODcxNDEkajMzJGwwJGgw",
    GEMINI_APP_ID: "ge-upc-hack-02",
    SEMAFORO: {
    verde:  0,
    ambar:  4
    } 
};
CONFIG.url = (key) => CONFIG.API_BASE + CONFIG.ENDPOINTS[key];
