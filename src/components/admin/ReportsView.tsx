import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../../config/api';
import '../gestor/GestorView.css';

interface ColumnaReporte {
  key: string;
  label: string;
}

type FilaReporte = Record<string, string | number | null | undefined>;

interface RespuestaReporte {
  status: boolean;
  message?: string;
  origen?: string;
  anio?: number;
  columnas?: ColumnaReporte[];
  data?: FilaReporte[];
}

interface FiltrosReporte {
  enlace: string;
  estatus: string;
  origen: string;
  ur: string;
  fechaInicio: string;
  fechaFin: string;
}

const obtenerValor = (fila: FilaReporte, key: string) => {
  if (!fila) return '';
  return (
    fila[key] ??
    fila[key.toLowerCase()] ??
    fila[key.toUpperCase()] ??
    ''
  );
};

const nombresEstatus: Record<string, string> = {
  '1': 'Pendiente',
  '2': 'Entregada',
  '3': 'Sustituida',
  '4': 'Cancelada',
  '5': 'Dispersada',
};

const formatearFecha = (valorFecha: any, incluirHora = false) => {
  if (!valorFecha) return '—';

  const fecha = new Date(valorFecha);

  if (isNaN(fecha.getTime())) {
    return String(valorFecha);
  }

  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const anio = fecha.getFullYear();

  if (!incluirHora) {
    return `${dia}/${mes}/${anio}`;
  }

  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  const segundos = String(fecha.getSeconds()).padStart(2, '0');

  return `${dia}/${mes}/${anio} ${horas}:${minutos}:${segundos}`;
};

const obtenerValorMostrado = (fila: FilaReporte, key: string) => {
  const valor = obtenerValor(fila, key);
  const upperKey = key.toUpperCase();

  if (upperKey === 'IDSTATUS') {
    return nombresEstatus[String(valor).trim()] ?? String(valor || '—');
  }
  if (upperKey === 'ORIGEN') {
    const origenRegistro = String(valor).trim().toUpperCase();
    if (origenRegistro === 'SC') return 'Sector Central (SSPC)';
    if (origenRegistro === 'GN') return 'Guardia Nacional';
  }
  if (upperKey.includes('DISPERSION')) {
    return formatearFecha(valor, true);
  }
  if (upperKey === 'CREATED_AT' || upperKey === 'FECHAENTREGA') {
    return formatearFecha(valor, false);
  }
  return valor !== null && valor !== undefined && String(valor).trim() !== ''
    ? String(valor)
    : 'N/A';
};

export function ReportsView() {
  const [anios, setAnios] = useState<number[]>([]);
  const [anioSeleccionado, setAnioSeleccionado] = useState('');
  const [columnas, setColumnas] = useState<ColumnaReporte[]>([]);
  const [registros, setRegistros] = useState<FilaReporte[]>([]);
  const [origen, setOrigen] = useState('');
  const [cargandoAnios, setCargandoAnios] = useState(true);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [descargandoExcel, setDescargandoExcel] = useState(false);
  const [marcandoDispersion, setMarcandoDispersion] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');
  const [error, setError] = useState('');

  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [filtros, setFiltros] = useState<FiltrosReporte>({
    enlace: '',
    estatus: '',
    origen: '',
    ur: '',
    fechaInicio: '',
    fechaFin: '',
  });

  const token = () => localStorage.getItem('auth_token');

  const opcionesFiltro = (key: string) =>
    Array.from(
      new Set(
        registros
          .map((registro) => String(obtenerValor(registro, key)).trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

  const opcionesEnlace = opcionesFiltro('IDENLACE');
  const tieneColumnaOrigen = columnas.some((c) => c.key.toUpperCase() === 'ORIGEN');

  const columnasVisibles = useMemo(() => {
    let cols = columnas;
    if (origen !== 'GN') {
      const keysExclusivasGN = ['PUESTO', 'UBICACION', 'CLAVE', 'MODALIDAD'];
      cols = columnas.filter((col) => !keysExclusivasGN.includes(col.key.toUpperCase()));
    }
    const tieneFechaEntrega = cols.some((c) => c.key.toUpperCase() === 'FECHAENTREGA');
    if (!tieneFechaEntrega) {
      cols = [...cols, { key: 'FECHAENTREGA', label: 'Fecha de entrega' }];
    }
    return cols;
  }, [columnas, origen]);

  const registrosFiltrados = registros.filter((registro) => {
    const cumpleEnlace =
      !filtros.enlace || String(obtenerValor(registro, 'IDENLACE')).trim() === filtros.enlace;
    const cumpleEstatus =
      !filtros.estatus || String(obtenerValor(registro, 'IDSTATUS')).trim() === filtros.estatus;
    const cumpleOrigen =
      !filtros.origen ||
      String(obtenerValor(registro, 'ORIGEN')).trim().toUpperCase() === filtros.origen;
    const cumpleUr =
      !filtros.ur || String(obtenerValor(registro, 'UR')).trim() === filtros.ur;

    let cumpleFecha = true;
    const fechaEntregaVal = obtenerValor(registro, 'FECHAENTREGA');
    if (filtros.fechaInicio || filtros.fechaFin) {
      if (!fechaEntregaVal) {
        cumpleFecha = false;
      } else {
        const fechaEntrega = new Date(String(fechaEntregaVal)).setHours(0, 0, 0, 0);
        if (filtros.fechaInicio) {
          const inicio = new Date(filtros.fechaInicio).setHours(0, 0, 0, 0);
          if (fechaEntrega < inicio) cumpleFecha = false;
        }
        if (filtros.fechaFin) {
          const fin = new Date(filtros.fechaFin).setHours(0, 0, 0, 0);
          if (fechaEntrega > fin) cumpleFecha = false;
        }
      }
    }

    return cumpleEnlace && cumpleEstatus && cumpleOrigen && cumpleUr && cumpleFecha;
  });

  const totalPaginas = Math.max(1, Math.ceil(registrosFiltrados.length / porPagina));
  const inicio = (pagina - 1) * porPagina;
  const registrosPagina = registrosFiltrados.slice(inicio, inicio + porPagina);

  useEffect(() => {
    const cargarAnios = async () => {
      setCargandoAnios(true);
      setError('');

      try {
        const response = await fetch(apiUrl('admin/reportes/anios'), {
          headers: {
            Authorization: `Bearer ${token()}`,
            Accept: 'application/json',
          },
        });
        const data = await response.json();

        if (!response.ok || !data.status) {
          throw new Error(data.message || 'No se pudieron consultar los años.');
        }

        const lista = (data.data ?? []).map((anio: number | string) => Number(anio));
        setAnios(lista);
        setOrigen(data.origen ?? '');

        if (lista.length > 0) {
          setAnioSeleccionado(String(lista[0]));
        } else {
          setRegistros([]);
          setColumnas([]);
          setPagina(1);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al consultar años.');
      } finally {
        setCargandoAnios(false);
      }
    };

    void cargarAnios();
  }, []);

  const cargarReporte = useCallback(async () => {
    if (!anioSeleccionado) return;

    setCargandoReporte(true);
    setError('');

    try {
      const params = new URLSearchParams({
        anio: anioSeleccionado,
        ...(filtros.fechaInicio && { fecha_inicio: filtros.fechaInicio }),
        ...(filtros.fechaFin && { fecha_fin: filtros.fechaFin }),
      });
      const response = await fetch(
        `${apiUrl('admin/reportes/registros')}?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token()}`,
            Accept: 'application/json',
          },
        }
      );
      const data: RespuestaReporte = await response.json();

      if (!response.ok || !data.status) {
        throw new Error(data.message || 'No se pudo cargar el reporte.');
      }

      setOrigen(data.origen ?? '');
      setColumnas(data.columnas ?? []);
      setRegistros(data.data ?? []);
      setPagina(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el reporte.');
      setColumnas([]);
      setRegistros([]);
      setPagina(1);
    } finally {
      setCargandoReporte(false);
    }
  }, [anioSeleccionado, filtros.fechaInicio, filtros.fechaFin]);

  useEffect(() => {
    void cargarReporte();
  }, [cargarReporte]);

  const marcarComoDispersar = async () => {
    if (registrosFiltrados.length === 0) return;

    const idsRegistros = registrosFiltrados
      .map(
        (fila) =>
          obtenerValor(fila, 'IDREGISTER') ||
          obtenerValor(fila, 'IDTARJETA') ||
          obtenerValor(fila, 'ID')
      )
      .filter((id) => id !== '' && id !== null && id !== undefined);

    setMarcandoDispersion(true);
    setError('');
    setMensajeExito('');

    try {
      const response = await fetch(apiUrl('admin/reportes/marcar-dispersion'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token()}`,
          Accept: 'application/json',
        },
        body: JSON.stringify({
          idStatus: 5,
          anio: Number(anioSeleccionado),
          ids: idsRegistros,
          enlace: filtros.enlace || null,
          estatus: filtros.estatus || null,
          origen: filtros.origen || null,
          ur: filtros.ur || null,
          fecha_inicio: filtros.fechaInicio || null,
          fecha_fin: filtros.fechaFin || null,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.status === false) {
        throw new Error(
          data.message || 'No se pudieron marcar las tarjetas como dispersadas (ID 5).'
        );
      }

      const tarjetasActualizadas =
        typeof data.tarjetasActualizadas === 'number'
          ? ` y ${data.tarjetasActualizadas} tarjeta(s) en CARDS`
          : '';

      setMensajeExito(
        data.message ||
          `Se marcaron ${registrosFiltrados.length} registro(s)${tarjetasActualizadas} con estatus 5 (Dispersada).`
      );

      await cargarReporte();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al marcar como dispersar.'
      );
    } finally {
      setMarcandoDispersion(false);
    }
  };

  const exportarExcel = async () => {
    if (registrosFiltrados.length === 0) return;

    setDescargandoExcel(true);
    try {
      const params = new URLSearchParams({
        anio: anioSeleccionado,
        incluir_hora_dispersion: '1',
        ...(filtros.enlace && { enlace: filtros.enlace }),
        ...(filtros.estatus && { estatus: filtros.estatus }),
        ...(filtros.origen && { origen: filtros.origen }),
        ...(filtros.ur && { ur: filtros.ur }),
        ...(filtros.fechaInicio && { fecha_inicio: filtros.fechaInicio }),
        ...(filtros.fechaFin && { fecha_fin: filtros.fechaFin }),
      });

      const response = await fetch(
        `${apiUrl('admin/reportes/exportar-excel')}?${params.toString()}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token()}`,
            Accept:
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Error al exportar el archivo Excel.');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = `reporte_empleados_${origen || 'registros'}_${anioSeleccionado}.xlsx`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al exportar Excel.');
    } finally {
      setDescargandoExcel(false);
    }
  };

  const origenLabel =
    origen === 'TODOS'
      ? 'todos los orígenes'
      : origen === 'SC'
        ? 'Sector Central (SSPC)'
        : 'Guardia Nacional';

  return (
    <div className="gestor-container">
      <div className="gestor-header">
        <h2 className="gestor-title">Reportes de registros</h2>
        <p className="gestor-subtitle">
          Consulta los registros por año correspondientes a tu origen: {origenLabel}.
        </p>
      </div>

      <div className="gestor-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'end',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ minWidth: 220 }}>
            <label className="gestor-input-label" htmlFor="reporte-anio">
              AÑO DE REGISTRO
            </label>
            <select
              id="reporte-anio"
              className="gestor-text-input"
              value={anioSeleccionado}
              onChange={(event) => {
                setAnioSeleccionado(event.target.value);
                setFiltros({
                  enlace: '',
                  estatus: '',
                  origen: '',
                  ur: '',
                  fechaInicio: '',
                  fechaFin: '',
                });
                setMensajeExito('');
                setPagina(1);
              }}
              disabled={cargandoAnios || anios.length === 0}
              style={{ marginTop: 6 }}
            >
              {anios.length === 0 && <option value="">Sin años disponibles</option>}
              {anios.map((anio) => (
                <option key={anio} value={anio}>
                  {anio}
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${
                opcionesEnlace.length > 1
                  ? tieneColumnaOrigen
                    ? 4
                    : 3
                  : tieneColumnaOrigen
                    ? 3
                    : 2
              }, minmax(120px, 1fr))`,
              gap: 12,
              flex: '1 1 700px',
              minWidth: 0,
            }}
          >
            {opcionesEnlace.length > 1 && (
              <div>
                <label className="gestor-input-label" htmlFor="reporte-enlace">
                  ENLACE
                </label>
                <select
                  id="reporte-enlace"
                  className="gestor-text-input"
                  value={filtros.enlace}
                  onChange={(event) => {
                    setFiltros((actual) => ({ ...actual, enlace: event.target.value }));
                    setPagina(1);
                  }}
                  disabled={cargandoReporte}
                >
                  <option value="">Todos</option>
                  {opcionesEnlace.map((valor) => (
                    <option key={valor} value={valor}>
                      {valor}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="gestor-input-label" htmlFor="reporte-estatus">
                ESTATUS
              </label>
              <select
                id="reporte-estatus"
                className="gestor-text-input"
                value={filtros.estatus}
                onChange={(event) => {
                  setFiltros((actual) => ({ ...actual, estatus: event.target.value }));
                  setPagina(1);
                }}
                disabled={cargandoReporte}
              >
                <option value="">Todos</option>
                {opcionesFiltro('IDSTATUS').map((valor) => (
                  <option key={valor} value={valor}>
                    {nombresEstatus[valor] ?? valor}
                  </option>
                ))}
              </select>
            </div>
            {tieneColumnaOrigen && (
              <div>
                <label className="gestor-input-label" htmlFor="reporte-origen">
                  ORIGEN
                </label>
                <select
                  id="reporte-origen"
                  className="gestor-text-input"
                  value={filtros.origen}
                  onChange={(event) => {
                    setFiltros((actual) => ({ ...actual, origen: event.target.value }));
                    setPagina(1);
                  }}
                  disabled={cargandoReporte}
                >
                  <option value="">Todos</option>
                  {opcionesFiltro('ORIGEN').map((valor) => (
                    <option key={valor} value={valor.toUpperCase()}>
                      {valor.toUpperCase() === 'SC'
                        ? 'Sector Central (SSPC)'
                        : valor.toUpperCase() === 'GN'
                          ? 'Guardia Nacional'
                          : valor}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="gestor-input-label" htmlFor="reporte-ur">
                UR
              </label>
              <select
                id="reporte-ur"
                className="gestor-text-input"
                value={filtros.ur}
                onChange={(event) => {
                  setFiltros((actual) => ({ ...actual, ur: event.target.value }));
                  setPagina(1);
                }}
                disabled={cargandoReporte}
              >
                <option value="">Todas</option>
                {opcionesFiltro('UR').map((valor) => (
                  <option key={valor} value={valor}>
                    {valor}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={marcarComoDispersar}
              disabled={
                cargandoReporte ||
                marcandoDispersion ||
                registrosFiltrados.length === 0
              }
              style={{ marginTop: 0 }}
            >
              {marcandoDispersion
                ? 'Marcando ID 5...'
                : `✓ Dispersar (${registrosFiltrados.length})`}
            </button>

            <button
              type="button"
              className="btn-success"
              onClick={exportarExcel}
              disabled={
                cargandoReporte ||
                descargandoExcel ||
                registrosFiltrados.length === 0
              }
              style={{ marginTop: 0 }}
            >
              {descargandoExcel
                ? 'Generando Excel...'
                : `Exportar Excel (${registrosFiltrados.length})`}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
          <div style={{ flex: '1 1 200px' }}>
            <label className="gestor-input-label" htmlFor="reporte-fecha-inicio">
              FECHA INICIO (ENTREGA)
            </label>
            <input
              id="reporte-fecha-inicio"
              type="date"
              className="gestor-text-input"
              value={filtros.fechaInicio}
              onClick={(e) => {
                if (typeof (e.target as HTMLInputElement).showPicker === 'function') {
                  (e.target as HTMLInputElement).showPicker();
                }
              }}
              onChange={(event) => {
                setFiltros((actual) => ({ ...actual, fechaInicio: event.target.value }));
                setPagina(1);
              }}
              disabled={cargandoReporte}
            />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label className="gestor-input-label" htmlFor="reporte-fecha-fin">
              FECHA FIN (ENTREGA)
            </label>
            <input
              id="reporte-fecha-fin"
              type="date"
              className="gestor-text-input"
              value={filtros.fechaFin}
              onClick={(e) => {
                if (typeof (e.target as HTMLInputElement).showPicker === 'function') {
                  (e.target as HTMLInputElement).showPicker();
                }
              }}
              onChange={(event) => {
                setFiltros((actual) => ({ ...actual, fechaFin: event.target.value }));
                setPagina(1);
              }}
              disabled={cargandoReporte}
            />
          </div>
        </div>
      </div>

      {mensajeExito && (
        <div
          className="gestor-card"
          role="status"
          style={{ color: '#0f5132', backgroundColor: '#d1e7dd' }}
        >
          {mensajeExito}
        </div>
      )}

      {error && (
        <div className="gestor-card" role="alert" style={{ color: '#842029' }}>
          {error}
        </div>
      )}

      {cargandoAnios || cargandoReporte ? (
        <div className="gestor-loading">Cargando reporte...</div>
      ) : (
        <div className="gestor-table-card">
          <div className="gestor-table-wrapper">
            <table className="gestor-table">
              <thead>
                <tr>
                  {columnasVisibles.map((columna) => (
                    <th key={columna.key}>{columna.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {registrosPagina.map((registro, index) => (
                  <tr
                    key={String(obtenerValor(registro, 'IDREGISTER') || inicio + index)}
                    className={
                      (inicio + index) % 2 === 0 ? 'gestor-tr-even' : 'gestor-tr-odd'
                    }
                  >
                    {columnasVisibles.map((columna) => (
                      <td className="gestor-td" key={columna.key}>
                        {obtenerValorMostrado(registro, columna.key)}
                      </td>
                    ))}
                  </tr>
                ))}

                {registrosFiltrados.length === 0 && (
                  <tr>
                    <td
                      colSpan={Math.max(columnasVisibles.length, 1)}
                      className="gestor-empty-row"
                    >
                      {registros.length === 0
                        ? `No hay registros de ${origenLabel} para el año seleccionado.`
                        : 'No hay registros que coincidan con los filtros seleccionados.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              padding: 12,
            }}
          >
            <span>
              {registrosFiltrados.length === 0
                ? 'Sin resultados'
                : `Mostrando ${inicio + 1}–${Math.min(
                    inicio + porPagina,
                    registrosFiltrados.length
                  )} de ${registrosFiltrados.length}`}
            </span>

            <label>
              Filas por página:{' '}
              <select
                value={porPagina}
                onChange={(event) => {
                  setPorPagina(Number(event.target.value));
                  setPagina(1);
                }}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
                disabled={pagina === 1 || registrosFiltrados.length === 0}
              >
                Anterior
              </button>

              <span>
                Página {pagina} de {totalPaginas}
              </span>

              <button
                type="button"
                onClick={() =>
                  setPagina((actual) => Math.min(totalPaginas, actual + 1))
                }
                disabled={pagina >= totalPaginas || registrosFiltrados.length === 0}
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}