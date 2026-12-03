export interface MoraDriver {
  factor: string;
  impacto: number;
  efecto: string;
}

export interface PortfolioRec {
  codigo: string;
  producto: string;
  prioridad: number;
  score: number;
  senales: string[];
  justificacion: string;
  ahorro_kwh_mes: number;
  ahorro_cop_mes: number;
}

export interface NewBusinessRec {
  codigo: string;
  producto: string;
  motivo: string;
  ahorro_potencial_kwh_mes: number;
}

export interface HourlyPoint {
  hour: number;
  cons_mean: number;
  cons_weekday: number;
  cons_weekend: number;
  injec_mean?: number;
  reactive_in_mean?: number;
  reactive_ex_mean?: number;
}

export interface MonthlyHistoryPoint {
  year_month: string;
  payment_value: number;
  state: string;
  is_mora: number;
  val_reactiva_exceso: number;
  cons_mes_norm_kwh: number | null;
  pago_digital: boolean;
}

export interface Household {
  id_service: string;
  id_account: string;
  estrato_proxy: string;
  topology: string;
  horas_medidas: number;
  cons_mensual_norm_kwh: number;
  cons_diario_kwh: number;
  base_load_kw: number;
  base_load_share: number;
  peak_share: number;
  peak_to_valley: number;
  weekend_ratio: number;
  react_ex_ratio: number;
  react_ex_mensual_kvarh: number;
  reactiva_cobro_prom_cop: number;
  pf_mean: number;
  has_solar: boolean;
  injec_mensual_kwh: number;
  zero_voltage_hours: number;
  factura_prom_cop: number;
  pct_pago_digital: number;
  facturas_mora_corte: number;
  max_dias_mora_corte: number;
  tasa_mora_hist: number;
  cluster_id: number;
  cluster_name: string;
  pca_x: number;
  pca_y: number;
  nilm_base_pct: number;
  nilm_picos_pct: number;
  nilm_motores_pct: number;
  nilm_noche_pct: number;
  nilm_otros_pct: number;
  nilm_base_kwh_mes: number;
  nilm_picos_kwh_mes: number;
  nilm_motores_kwh_mes: number;
  nilm_noche_kwh_mes: number;
  nilm_otros_kwh_mes: number;
  nilm_solar_injec_kwh_mes: number;
  prob_mora: number;
  prob_mora_pct: number;
  riesgo_mora_nivel: string;
  mora_drivers: MoraDriver[];
  sub_eficiencia: number;
  sub_pico: number;
  sub_calidad: number;
  sub_pago: number;
  ice_score: number;
  ice_band: string;
  ice_rank: number;
  rec_1_codigo: string;
  rec_2_codigo: string;
  rec_3_codigo: string;
  portafolio_top3: PortfolioRec[];
  nuevo_negocio: NewBusinessRec;
  elnino_ahorro_kwh_mes: number;
  elnino_ahorro_pct: number;
  elnino_ahorro_cop_mes: number;
  elnino_ahorro_kwh_anual: number;
  elnino_ahorro_cop_anual: number;
  elnino_reduccion_pico_kwh_mes: number;
  elnino_agua_m3_anual: number;
  elnino_co2_kg_anual: number;
  elnino_acciones: string[];
  hourly_profile?: HourlyPoint[];
  monthly_history?: MonthlyHistoryPoint[];
}

export interface OverviewResponse {
  audit: {
    cutoff_date: string;
    consumos: {
      total_lecturas_horarias: number;
      hogares_unicos: number;
      rango_fechas_ami: string[];
      topologias: Record<string, number>;
      hogares_con_solar: string[];
    };
    facturas: {
      total_facturas: number;
      facturas_con_concepts_triplicados: number;
      tasa_mora_global_facturas: number;
    };
    mora_corte: {
      total_facturas_en_mora: number;
      hogares_en_mora_corte: number;
    };
  };
  clustering: {
    algoritmo_seleccionado: string;
    pca_explained_variance: number[];
    evaluacion_modelos: Array<{
      modelo: string;
      k: number;
      silhouette: number;
      calinski_harabasz: number;
      davies_bouldin: number;
    }>;
    clusters: Array<{
      cluster_id: number;
      nombre: string;
      descripcion: string;
      n_hogares: number;
      hogares: string[];
      cons_mensual_prom_kwh: number;
      base_load_share_prom: number;
      peak_share_prom: number;
      react_ex_ratio_prom: number;
      pf_prom: number;
    }>;
  };
  mora_model: {
    n_facturas_entrenamiento: number;
    modelo_seleccionado: string;
    comparativa_modelos: Array<{
      modelo: string;
      group_roc_auc: number;
      time_roc_auc: number;
      time_pr_auc: number;
      group_brier: number;
    }>;
    importancia_global: Array<{
      feature: string;
      label: string;
      coef: number;
      direction: string;
    }>;
  };
  ice: {
    weights: Record<string, number>;
    justificacion_pesos: Record<string, string>;
    sensibilidad_ranking: {
      spearman_vs_pesos_iguales: number;
      spearman_vs_pesos_entropia: number;
    };
    resumen_global: {
      ice_promedio: number;
      ice_mediana: number;
      ice_min: number;
      ice_max: number;
      distribucion_bandas: Record<string, number>;
    };
  };
  elnino: {
    muestra_22_hogares: {
      consumo_mensual_total_kwh: number;
      ahorro_mensual_total_kwh: number;
      ahorro_porcentual_promedio: number;
      ahorro_anual_total_kwh: number;
      ahorro_anual_clientes_cop: number;
      agua_preservada_m3_anual: number;
      co2_evitado_kg_anual: number;
    };
    frecuencia_recomendaciones_portafolio: Record<string, number>;
    proyeccion_escalable_epm: {
      base_residencial_referencia: number;
      factor_hidrico_m3_por_kwh: number;
      escenarios: Array<{
        adopcion_pct: number;
        hogares_epm: number;
        ahorro_gwh_anual: number;
        agua_preservada_millones_m3_anual: number;
        ahorro_clientes_miles_millones_cop_anual: number;
      }>;
    };
  };
  global_hourly_profile: HourlyPoint[];
  households: Household[];
}

export interface HealthResponse {
  status: string;
  households_loaded: number;
  openai_configured: boolean;
  openai_model: string;
}

export interface SimulationResponse {
  adoption_pct: number;
  efficiency_multiplier: number;
  hogares_alcanzados: number;
  ahorro_gwh_anual: number;
  reduccion_pico_gwh_mes: number;
  agua_preservada_millones_m3_anual: number;
  ahorro_clientes_miles_millones_cop_anual: number;
  co2_evitado_kilotoneladas_anual: number;
  piscinas_olimpicas_agua: number;
}

export interface AgentChatResponse {
  reply: string;
  model: string;
  mode: string;
  tools_used: Array<{ tool: string; args: Record<string, unknown> }>;
  live_openai: boolean;
}
