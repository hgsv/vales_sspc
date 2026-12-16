import React, { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { API_ENDPOINTS, apiUrl } from '../../config/api';
import '../gestor/GestorView.css';
import { TarjetasView } from './TarjetasView';
import { SeccionDocumentosAnexos } from './SeccionDocumentosAnexos';

interface Documento {
  idDocument?: number | string;
  iddocument?: number | string;
  IDDOCUMENT?: number | string;
  document?: string;
  idTypeDocument?: number | string;
  IDTYPEDOCUMENT?: number | string;
  idtypedocument?: number | string;
  idRegister?: number | string;
  status?: number | string | null;
  estatus?: number | string | null;
  rechazado?: boolean;
  observacion?: string | null;
  OBSERVACION?: string | null;
  url?: string;
  [key: string]: any;
}

interface RegistroVale {
  idRegister?: number | string;
  idregister?: number | string;
  IDREGISTER?: number | string;

  idStatus?: number | string;
  idstatus?: number | string;
  IDSTATUS?: number | string;

  fechaEntrega?: string;
  fechaentrega?: string;
  FECHAENTREGA?: string;

  ID_USER?: number | string | null;
  id_user?: number | string | null;
  idUser?: number | string | null;

  ENTREGADO_POR?: string | null;
  entregado_por?: string | null;
  entregadoPor?: string | null;

  NOMBRECOMPLETO?: string;
  nombrecompleto?: string;
  nombreCompleto?: string;

  numEmpleado?: string;
  numempleado?: string;
  NUMEMPLEADO?: string;

  nomEmpleado?: string;
  nomempleado?: string;
  NOMEMPLEADO?: string;

  appEmpleado?: string;
  appempleado?: string;
  APPEMPLEADO?: string;

  idEnlace?: number | string;
  idenlace?: number | string;
  IDENLACE?: number | string;

  origen?: string;
  ORIGEN?: string;

  rfc?: string;
  RFC?: string;
  curp?: string;
  CURP?: string;

  cuentaInicial?: string;
  cuentainicial?: string;
  CUENTAINICIAL?: string;

  pension?: string | number | null;
  PENSION?: string | number | null;

  importe?: string | number | null;
  IMPORTE?: string | number | null;
  Importe?: string | number | null;

  documentos?: Documento[];
}

type CampoFiltro =
  | 'numero'
  | 'nombre'
  | 'enlace'
  | 'origen'
  | 'cuenta'
  | 'pension'
  | 'importe'
  | 'estatus'
  | 'fechaEntrega';

const obtenerDocumentosRechazados = (documentos: Documento[]): Documento[] =>
  documentos.filter((doc) => {
    const estatusDoc = Number(doc.status ?? doc.estatus ?? -1);
    return estatusDoc === 0 || Boolean(doc.rechazado);
  });

const obtenerPorcentajeRegistro = (
  documentos: Documento[],
  estatusActual: number
): number => {
  const tieneArchivosCargados = documentos.length > 0;
  const todosValidados =
    tieneArchivosCargados &&
    documentos.every((doc) => Number(doc.status ?? 0) === 1);
  const tarjetaEntregada = estatusActual === 2;

  if (tarjetaEntregada && todosValidados) {
    return 100;
  }

  if (tieneArchivosCargados) {
    return 50;
  }

  return 0;
};

function BarraPorcentaje({ porcentaje }: { porcentaje: number }) {
  const valorSeguro = Math.max(0, Math.min(100, porcentaje));
  const colorBarra =
    valorSeguro === 100
      ? '#16a34a'
      : valorSeguro >= 50
        ? '#0284c7'
        : '#d97706';

  return (
    <div style={{ minWidth: '110px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '11px',
          fontWeight: 600,
          marginBottom: '4px',
        }}
      >
        <span>{valorSeguro}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={valorSeguro}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          width: '100%',
          height: '8px',
          backgroundColor: '#e5e7eb',
          borderRadius: '999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${valorSeguro}%`,
            height: '100%',
            backgroundColor: colorBarra,
            transition: 'width 0.25s ease',
          }}
        />
      </div>
    </div>
  );
}

export function EstatusValesView({ idType }: { idType?: number | null }) {
  const [registros, setRegistros] = useState<RegistroVale[]>([]);
  const [documentosPorRegistro, setDocumentosPorRegistro] = useState<
    Record<string, Documento[]>
  >({});
  const [loading, setLoading] = useState(false);
  const [filtroEstatus, setFiltroEstatus] = useState('todos');
  const [soloRechazados, setSoloRechazados] = useState(false);

  // Estados para Tarjetas e Importe
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importeCarga, setImporteCarga] = useState('15000');

  // Estados para Pensiones
  const [selectedPensionesFile, setSelectedPensionesFile] = useState<File | null>(null);

  const [registroTarjetas, setRegistroTarjetas] =
    useState<RegistroVale | null>(null);

  // Estado para el modal de documentos anexos
  const [modalDocsRegisterId, setModalDocsRegisterId] = useState<number | string | null>(null);

  const [filtros, setFiltros] = useState<Record<CampoFiltro, string>>({
    numero: '',
    nombre: '',
    enlace: '',
    origen: '',
    cuenta: '',
    pension: '',
    importe: '',
    estatus: '',
    fechaEntrega: '',
  });

  const [seleccionadosIds, setSeleccionadosIds] = useState<Set<string>>(
    () => new Set()
  );
  const [descargandoFormatos, setDescargandoFormatos] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState<number | 'all'>(10);

  const obtenerId = (reg: RegistroVale) =>
    reg.idRegister ?? reg.idregister ?? reg.IDREGISTER;

  const obtenerEstatus = (reg: RegistroVale) =>
    Number(reg.idStatus ?? reg.idstatus ?? reg.IDSTATUS);

  const obtenerFechaEntrega = (reg: RegistroVale) =>
    reg.fechaEntrega ?? reg.fechaentrega ?? reg.FECHAENTREGA ?? '';

  const obtenerEntregadoPor = (reg: RegistroVale): string => {
    const nombre =
      reg.ENTREGADO_POR ?? reg.entregado_por ?? reg.entregadoPor ?? '';

    if (String(nombre).trim() !== '') {
      return String(nombre).trim();
    }

    const idUser = reg.ID_USER ?? reg.id_user ?? reg.idUser ?? '';
    if (String(idUser).trim() !== '') {
      return `Usuario #${String(idUser).trim()}`;
    }

    return '';
  };

  const formatearFechaEntrega = (fechaRaw: string) =>
    fechaRaw
      ? new Date(fechaRaw).toLocaleString('es-MX', {
          dateStyle: 'short',
          timeStyle: 'medium',
        })
      : '-';

  const obtenerNombreEstatus = (estatus: number) => {
    switch (estatus) {
      case 1:
        return 'Pendiente';
      case 2:
        return 'Entregada';
      case 3:
        return 'Sustituida';
      case 4:
        return 'Cancelada';
      default:
        return 'Desconocido';
    }
  };

  const obtenerNumeroEmpleado = (reg: RegistroVale) =>
    reg.numEmpleado ?? reg.numempleado ?? reg.NUMEMPLEADO ?? '';

  const obtenerNombreCompleto = (reg: RegistroVale) => {
    const nombreGuardado =
      reg.NOMBRECOMPLETO ?? reg.nombrecompleto ?? reg.nombreCompleto;

    if (nombreGuardado?.trim()) {
      return nombreGuardado.trim();
    }

    const nombre = reg.NOMEMPLEADO ?? reg.nomEmpleado ?? reg.nomempleado ?? '';
    const apellido =
      reg.APPEMPLEADO ?? reg.appEmpleado ?? reg.appempleado ?? '';

    return `${nombre} ${apellido}`.trim();
  };

  const obtenerEnlace = (reg: RegistroVale) =>
    reg.IDENLACE ?? reg.idEnlace ?? reg.idenlace ?? '';

  const obtenerOrigen = (reg: RegistroVale) => {
    const origen = String(reg.ORIGEN ?? reg.origen ?? '').trim().toUpperCase();
    if (origen === 'SC') return 'SECTOR CENTRAL';
    if (origen === 'GN') return 'PERSONAL DE CARRERA';
    return origen || '-';
  };

  const obtenerCuenta = (reg: RegistroVale) =>
    reg.CUENTAINICIAL ?? reg.cuentaInicial ?? reg.cuentainicial ?? '';

  const obtenerPension = (reg: RegistroVale) =>
    reg.PENSION ?? reg.pension ?? '';

  const obtenerImporte = (reg: RegistroVale) =>
    reg.importe ?? reg.IMPORTE ?? reg.Importe ?? '';

  const handleDocumentosChange = useCallback(
    (idReg: number | string, docs: Documento[]) => {
      setDocumentosPorRegistro((prev) => ({
        ...prev,
        [String(idReg)]: docs,
      }));
    },
    []
  );

  const cargarDocumentosDeIds = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const token = localStorage.getItem('auth_token');

    await Promise.all(
      ids.map(async (id) => {
        try {
          const res = await fetch(
            `${API_ENDPOINTS.MAIN}/gestor/documentos/registro/${encodeURIComponent(id)}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/json',
              },
            }
          );
          const data = await res.json();
          if (res.ok && data.status) {
            setDocumentosPorRegistro((prev) => ({
              ...prev,
              [id]: Array.isArray(data.data) ? data.data : [],
            }));
          }
        } catch (err) {
          console.error(`Error al consultar documentos del registro ${id}:`, err);
        }
      })
    );
  }, []);

  const fetchRegistros = async () => {
    setLoading(true);
    const token = localStorage.getItem('auth_token');

    try {
      const response = await fetch(
        `${apiUrl('gestor/vales/registrados')}?estatus=${encodeURIComponent(
          filtroEstatus
        )}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || `Error HTTP ${response.status} al consultar los vales.`
        );
      }

      const listaRegistros: RegistroVale[] =
        data.data || data.registros || (Array.isArray(data) ? data : []);

      setRegistros(listaRegistros);
      setSeleccionadosIds(new Set());
      setPagina(1);

      const docsIniciales: Record<string, Documento[]> = {};
      listaRegistros.forEach((reg) => {
        const id = obtenerId(reg);
        if (id !== undefined && id !== null && Array.isArray(reg.documentos)) {
          docsIniciales[String(id)] = reg.documentos;
        }
      });
      setDocumentosPorRegistro(docsIniciales);
    } catch (error) {
      console.error('Error al obtener registros de vales:', error);
      setRegistros([]);
      setSeleccionadosIds(new Set());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegistros();
  }, [filtroEstatus]);

  const actualizarFiltro = (campo: CampoFiltro, valor: string) => {
    setFiltros((actuales) => ({
      ...actuales,
      [campo]: valor,
    }));
    setPagina(1);
  };

  const cambiarSeleccion = (id: number | string | undefined) => {
    if (id === undefined || id === null) return;

    const clave = String(id);

    setSeleccionadosIds((actuales) => {
      const nuevos = new Set(actuales);

      if (nuevos.has(clave)) {
        nuevos.delete(clave);
      } else {
        nuevos.add(clave);
      }

      return nuevos;
    });
  };

  const descargarFormatosSeleccionados = async () => {
    if (seleccionadosIds.size === 0) {
      alert('Selecciona al menos un registro para descargar sus formatos.');
      return;
    }

    const token = localStorage.getItem('auth_token');
    setDescargandoFormatos(true);

    try {
      for (const id of seleccionadosIds) {
        const response = await fetch(
          `${API_ENDPOINTS.MAIN}/gestor/vales/descargar-formatos/${encodeURIComponent(
            id
          )}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/pdf',
            },
          }
        );

        if (!response.ok) {
          const error = await response.json().catch(() => ({
            message: `No se pudieron generar los formatos del registro ${id}.`,
          }));

          throw new Error(
            error.message || `Error al descargar el registro ${id}.`
          );
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const enlace = document.createElement('a');

        enlace.href = url;
        enlace.download = `formato_entrega_${id}.docx`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();

        window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);

        await new Promise((resolve) => window.setTimeout(resolve, 300));
      }

      setSeleccionadosIds(new Set());
    } catch (error) {
      console.error('Error al descargar formatos seleccionados:', error);
      alert(
        error instanceof Error
          ? error.message
          : 'Error al descargar los formatos.'
      );
    } finally {
      setDescargandoFormatos(false);
    }
  };

  const handleCambiarEstatus = async (
    idRegister: number | string,
    nuevoEstatus: number
  ) => {
    if (nuevoEstatus === 2) {
      const confirmacion = await Swal.fire({
        title: '¿Confirmar entrega de tarjeta?',
        text: 'Se registrará la fecha, hora y usuario que realiza la entrega.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#16a34a',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Sí, confirmar entrega',
        cancelButtonText: 'Cancelar',
      });

      if (!confirmacion.isConfirmed) {
        return;
      }
    }

    const token = localStorage.getItem('auth_token');

    try {
      const response = await fetch(
        `${API_ENDPOINTS.MAIN}/gestor/vales/actualizar-estatus`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          body: JSON.stringify({
            idRegister,
            idStatus: nuevoEstatus,
          }),
        }
      );

      const data = await response.json();

      if (response.ok && data.status) {
        const fechaActualizada =
          data.fechaEntrega ??
          (nuevoEstatus === 2 ? new Date().toISOString() : null);
        const entregadoPorActualizado =
          data.entregadoPor ?? data.ENTREGADO_POR ?? null;

        setRegistros((prev) =>
          prev.map((reg) => {
            if (String(obtenerId(reg)) !== String(idRegister)) {
              return reg;
            }

            const nombreEntregaFinal =
              nuevoEstatus === 2
                ? entregadoPorActualizado || obtenerEntregadoPor(reg)
                : reg.ENTREGADO_POR;

            return {
              ...reg,
              idStatus: nuevoEstatus,
              IDSTATUS: nuevoEstatus,
              fechaEntrega:
                nuevoEstatus === 2
                  ? fechaActualizada || reg.fechaEntrega
                  : reg.fechaEntrega,
              FECHAENTREGA:
                nuevoEstatus === 2
                  ? fechaActualizada || reg.FECHAENTREGA
                  : reg.FECHAENTREGA,
              ...(nuevoEstatus === 2 && nombreEntregaFinal
                ? {
                    ENTREGADO_POR: nombreEntregaFinal,
                    entregado_por: nombreEntregaFinal,
                    entregadoPor: nombreEntregaFinal,
                  }
                : {}),
            };
          })
        );

        if (nuevoEstatus === 2) {
          await Swal.fire({
            icon: 'success',
            title: '¡Entrega registrada!',
            text: entregadoPorActualizado
              ? `Tarjeta marcada como entregada por ${entregadoPorActualizado}.`
              : 'La tarjeta ha sido marcada como entregada y se guardó la fecha/hora.',
            confirmButtonColor: '#800020',
          });
        }
      } else {
        alert(data.message || 'Error al actualizar el estatus.');
      }
    } catch (error) {
      console.error('Error en actualización de estatus:', error);
      alert('Error de conexión.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleEnviarArchivo = async () => {
    if (!selectedFile) {
      alert('Por favor selecciona un archivo de tarjetas primero.');
      return;
    }

    const importeNum = Number(importeCarga);
    if (!importeCarga.trim() || !Number.isFinite(importeNum) || importeNum <= 0) {
      await Swal.fire({
        icon: 'warning',
        title: 'Importe no válido',
        text: 'Ingresa un importe mayor que cero para continuar.',
        confirmButtonColor: '#800020',
      });
      return;
    }

    const token = localStorage.getItem('auth_token');
    const formData = new FormData();
    formData.append('archivo', selectedFile);
    formData.append('importe', importeCarga);

    setLoading(true);

    try {
      const response = await fetch(
        `${API_ENDPOINTS.MAIN}/gestor/vales/cargar-tarjetas`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (response.ok && data.status) {
        await Swal.fire({
          icon: 'success',
          title: 'Carga exitosa',
          text: data.message || 'Tarjetas cargadas e importe asignados correctamente.',
          confirmButtonColor: '#800020',
        });
        setSelectedFile(null);
        await fetchRegistros();
      } else {
        alert(data.message || 'Error al procesar el archivo.');
      }
    } catch (error) {
      console.error('Error al subir el archivo:', error);
      alert('Error de conexión al subir el archivo.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChangePensiones = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedPensionesFile(file);
    }
  };

  const handleEnviarArchivoPensiones = async () => {
    if (!selectedPensionesFile) {
      alert('Por favor selecciona un archivo de pensiones primero.');
      return;
    }

    const token = localStorage.getItem('auth_token');
    const formData = new FormData();
    formData.append('archivo', selectedPensionesFile);

    setLoading(true);

    try {
      const response = await fetch(
        `${API_ENDPOINTS.MAIN}/gestor/vales/cargar-pensiones`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (response.ok && data.status) {
        await Swal.fire({
          icon: 'success',
          title: 'Carga exitosa',
          text: data.message || 'Pensiones cargadas y asociadas correctamente.',
          confirmButtonColor: '#800020',
        });
        setSelectedPensionesFile(null);
        await fetchRegistros();
      } else {
        alert(data.message || 'Error al procesar el archivo de pensiones.');
      }
    } catch (error) {
      console.error('Error al subir el archivo de pensiones:', error);
      alert('Error de conexión al subir el archivo de pensiones.');
    } finally {
      setLoading(false);
    }
  };

  const abrirFormato = async (idRegister: number | string | undefined) => {
    if (idRegister === undefined || idRegister === null) {
      alert('Error: El ID del registro no está definido.');
      return;
    }

    const token = localStorage.getItem('auth_token');

    try {
      const response = await fetch(
        `${API_ENDPOINTS.MAIN}/gestor/vales/descargar-formatos/${encodeURIComponent(
          String(idRegister)
        )}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          },
        }
      );

      if (!response.ok) {
        const errData = await response
          .json()
          .catch(() => ({ message: 'Error desconocido' }));

        alert(
          `Error al generar Formato de Entrega: ${errData.message || response.statusText}`
        );
        return;
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = `formato_entrega_${idRegister}.docx`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();

      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      console.error('Error al descargar formato:', error);
      alert('Error de conexión al descargar el formato de entrega.');
    }
  };

  const registrosFiltrados = registros.filter((reg) => {
    const nombre = obtenerNombreCompleto(reg);
    const estatus = obtenerNombreEstatus(obtenerEstatus(reg)).toLowerCase();
    const enlace = String(obtenerEnlace(reg) || '-');
    const origen = obtenerOrigen(reg);
    const pension = String(obtenerPension(reg) || 'n/a');
    const importeRaw = obtenerImporte(reg);
    const importeTexto =
      importeRaw !== '' && importeRaw !== null && !Number.isNaN(Number(importeRaw))
        ? `${importeRaw} ${Number(importeRaw).toLocaleString('es-MX', {
            style: 'currency',
            currency: 'MXN',
          })}`
        : String(importeRaw || '-');

    const fechaEntregaTexto = [
      formatearFechaEntrega(obtenerFechaEntrega(reg)),
      obtenerEntregadoPor(reg),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const idReg = obtenerId(reg);
    const docsReg =
      idReg !== undefined && idReg !== null
        ? documentosPorRegistro[String(idReg)] ?? reg.documentos ?? []
        : reg.documentos ?? [];
    const cumpleFiltroRechazos =
      !soloRechazados || obtenerDocumentosRechazados(docsReg).length > 0;

    return (
      String(obtenerNumeroEmpleado(reg))
        .toLowerCase()
        .includes(filtros.numero.toLowerCase()) &&
      String(nombre)
        .toLowerCase()
        .includes(filtros.nombre.toLowerCase()) &&
      enlace.toLowerCase().includes(filtros.enlace.toLowerCase()) &&
      origen.toLowerCase().includes(filtros.origen.toLowerCase()) &&
      String(obtenerCuenta(reg) || 'sin asignación')
        .toLowerCase()
        .includes(filtros.cuenta.toLowerCase()) &&
      pension.toLowerCase().includes(filtros.pension.toLowerCase()) &&
      importeTexto.toLowerCase().includes(filtros.importe.toLowerCase()) &&
      estatus.includes(filtros.estatus.toLowerCase()) &&
      fechaEntregaTexto.includes(filtros.fechaEntrega.toLowerCase()) &&
      cumpleFiltroRechazos
    );
  });

  const registrosConRechazos = registrosFiltrados.filter((reg) => {
    const id = obtenerId(reg);
    const docs =
      id !== undefined && id !== null
        ? documentosPorRegistro[String(id)] ?? reg.documentos ?? []
        : reg.documentos ?? [];
    return obtenerDocumentosRechazados(docs).length > 0;
  }).length;

  const esTodos = porPagina === 'all';
  const cantidadPorPagina = esTodos
    ? Math.max(1, registrosFiltrados.length)
    : porPagina;

  const totalPaginas = esTodos
    ? 1
    : Math.max(1, Math.ceil(registrosFiltrados.length / cantidadPorPagina));

  const inicio = esTodos ? 0 : (pagina - 1) * cantidadPorPagina;
  const registrosPagina = esTodos
    ? registrosFiltrados
    : registrosFiltrados.slice(inicio, inicio + cantidadPorPagina);

  const idsPaginaActual = registrosPagina
    .map((reg) => obtenerId(reg))
    .filter((id): id is number | string => id !== undefined && id !== null)
    .map((id) => String(id));

  useEffect(() => {
    if (idsPaginaActual.length > 0) {
      void cargarDocumentosDeIds(idsPaginaActual);
    }
  }, [pagina, porPagina, registros, cargarDocumentosDeIds]);

  const todosPaginaSeleccionados =
    idsPaginaActual.length > 0 &&
    idsPaginaActual.every((id) => seleccionadosIds.has(id));

  const algunosPaginaSeleccionados =
    idsPaginaActual.some((id) => seleccionadosIds.has(id)) &&
    !todosPaginaSeleccionados;

  const toggleSeleccionarTodosPagina = () => {
    setSeleccionadosIds((actuales) => {
      const nuevos = new Set(actuales);
      if (todosPaginaSeleccionados) {
        idsPaginaActual.forEach((id) => nuevos.delete(id));
      } else {
        idsPaginaActual.forEach((id) => nuevos.add(id));
      }
      return nuevos;
    });
  };

  const inputFiltroStyle: React.CSSProperties = {
    boxSizing: 'border-box',
    width: '100%',
    minWidth: '85px',
    padding: '6px 8px',
    border: '1px solid #ced4da',
    borderRadius: '4px',
    fontSize: '12px',
  };

  if (registroTarjetas) {
    const idRegistroSeleccionado = obtenerId(registroTarjetas);

    if (idRegistroSeleccionado === undefined || idRegistroSeleccionado === null) {
      return (
        <div className="gestor-card">
          El registro seleccionado no tiene un ID válido.
        </div>
      );
    }

    return (
      <TarjetasView
        idRegister={idRegistroSeleccionado}
        onVolver={() => setRegistroTarjetas(null)}
        idType={idType}
      />
    );
  }

  return (
    <div className="gestor-container">
      <div
        className="gestor-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '15px',
        }}
      >
        <div>
          <h2 className="gestor-title">Control y Entrega de Tarjetas</h2>
        </div>

        {idType === 1 && (
          <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                type="number"
                placeholder="Importe (MXN)"
                value={importeCarga}
                onChange={(e) => setImporteCarga(e.target.value)}
                className="gestor-text-input"
                style={{ width: '130px', padding: '8px' }}
                min="0.01"
                step="0.01"
              />

              <label
                htmlFor="upload-tarjetas-input"
                className="btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  backgroundColor: '#0284c7',
                  borderColor: '#0284c7',
                  margin: 0,
                  padding: '8px 16px',
                  color: '#ffffff',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                📁 Cargar Tarjetas (.csv)
              </label>

              <input
                id="upload-tarjetas-input"
                type="file"
                accept=".csv,.txt,.xlsx,.xls"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />

              {selectedFile && (
                <button
                  type="button"
                  onClick={handleEnviarArchivo}
                  className="btn-primary"
                  style={{
                    backgroundColor: '#16a34a',
                    borderColor: '#16a34a',
                    padding: '8px 16px',
                    color: '#ffffff',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  ✅ Agregar tarjetas
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <label
                htmlFor="upload-pensiones-input"
                className="btn-primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  backgroundColor: '#0284c7',
                  borderColor: '#0284c7',
                  margin: 0,
                  padding: '8px 16px',
                  color: '#ffffff',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                📁 Cargar Pensiones (.xlsx)
              </label>

              <input
                id="upload-pensiones-input"
                type="file"
                accept=".csv,.xlsx,.xls"
                style={{ display: 'none' }}
                onChange={handleFileChangePensiones}
              />

              {selectedPensionesFile && (
                <button
                  type="button"
                  onClick={handleEnviarArchivoPensiones}
                  className="btn-primary"
                  style={{
                    backgroundColor: '#16a34a',
                    borderColor: '#16a34a',
                    padding: '8px 16px',
                    color: '#ffffff',
                    borderRadius: '6px',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  ✅ Agregar pensiones
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="gestor-card">
        {loading ? (
          <p>Cargando registros...</p>
        ) : (
          <>
            <p style={{ margin: 0 }}>
              Total de registros encontrados: {registrosFiltrados.length}
            </p>
            {registrosConRechazos > 0 && (
              <p
                style={{
                  color: '#991b1b',
                  fontWeight: 600,
                  marginTop: '6px',
                  marginBottom: 0,
                  fontSize: '13px',
                }}
              >
                ⚠️ {registrosConRechazos}{' '}
                {registrosConRechazos === 1
                  ? 'registro tiene documentos rechazados que requieren revisión o ser cargados de nuevo.'
                  : 'registros tienen documentos rechazados que requieren revisión o ser cargados de nuevo.'}
              </p>
            )}
          </>
        )}
      </div>

      <div
        className="gestor-card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <span className="gestor-section-title">Filtrar por Estatus:</span>
            <select
              value={filtroEstatus}
              onChange={(e) => setFiltroEstatus(e.target.value)}
              className="gestor-text-input"
              style={{ maxWidth: '250px', marginTop: '5px' }}
            >
              <option value="todos">Todos los registros</option>
              <option value="1">Pendientes</option>
              <option value="2">Entregadas</option>
              <option value="3">Sustituidas</option>
              <option value="4">Canceladas</option>
            </select>
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              paddingBottom: '8px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 600,
              color: '#991b1b',
            }}
          >
            <input
              type="checkbox"
              checked={soloRechazados}
              onChange={(e) => {
                setSoloRechazados(e.target.checked);
                setPagina(1);
              }}
            />
            Solo con documentos rechazados
          </label>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={fetchRegistros}
            className="btn-primary"
            style={{ marginTop: '20px' }}
          >
            🔄 Actualizar Lista
          </button>

          <button
            type="button"
            onClick={descargarFormatosSeleccionados}
            className="btn-primary"
            disabled={descargandoFormatos || seleccionadosIds.size === 0}
            style={{
              marginTop: '20px',
              backgroundColor: '#0284c7',
              opacity: seleccionadosIds.size === 0 ? 0.6 : 1,
              cursor: seleccionadosIds.size === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            {descargandoFormatos
              ? 'Descargando formatos...'
              : `📄 Descargar formatos seleccionados (${seleccionadosIds.size})`}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="gestor-loading">Cargando listado de vales...</div>
      ) : (
        <div className="gestor-table-card">
          <div className="gestor-table-wrapper">
            <table className="gestor-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>Seleccionar</th>
                  <th>Núm. Emp</th>
                  <th>Nombre Completo</th>

                  {idType !== 3 && <th>Enlace</th>}

                  {idType === 1 && <th>Origen del registro</th>}
                  <th>Cuenta Asignada</th>
                  <th>Pensiones</th>
                  <th>Importe</th>
                  <th style={{ textAlign: 'center' }}>Estatus Actual</th>
                  <th style={{ textAlign: 'center' }}>Avance</th>
                  <th style={{ textAlign: 'center' }}>Fecha Entrega</th>
                  <th style={{ textAlign: 'center' }}>Descargar formatos</th>
                  <th style={{ textAlign: 'center' }}>Asignar Estatus</th>
                  <th style={{ textAlign: 'center' }}>Documentos Anexos</th>
                  <th style={{ textAlign: 'center' }}>Tarjetas</th>
                </tr>

                <tr>
                  <th style={{ textAlign: 'center', padding: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos los registros de la página"
                        checked={todosPaginaSeleccionados}
                        ref={(el) => {
                          if (el) el.indeterminate = algunosPaginaSeleccionados;
                        }}
                        disabled={idsPaginaActual.length === 0}
                        onChange={toggleSeleccionarTodosPagina}
                        style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 600 }}>Todos</span>
                    </div>
                  </th>

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por número de empleado"
                      placeholder="Buscar..."
                      value={filtros.numero}
                      onChange={(e) => actualizarFiltro('numero', e.target.value)}
                    />
                  </th>

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por nombre"
                      placeholder="Buscar..."
                      value={filtros.nombre}
                      onChange={(e) => actualizarFiltro('nombre', e.target.value)}
                    />
                  </th>

                  {idType !== 3 && (
                    <th>
                      <input
                        style={inputFiltroStyle}
                        aria-label="Filtrar por enlace"
                        placeholder="Buscar..."
                        value={filtros.enlace}
                        onChange={(e) => actualizarFiltro('enlace', e.target.value)}
                      />
                    </th>
                  )}

                  {idType === 1 && (
                    <th>
                      <select
                        style={inputFiltroStyle}
                        aria-label="Filtrar por origen del registro"
                        value={filtros.origen}
                        onChange={(e) => actualizarFiltro('origen', e.target.value)}
                      >
                        <option value="">Todos</option>
                        <option value="sector central">Sector Central</option>
                        <option value="personal de carrera">Personal de Carrera</option>
                      </select>
                    </th>
                  )}

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por cuenta asignada"
                      placeholder="Buscar..."
                      value={filtros.cuenta}
                      onChange={(e) => actualizarFiltro('cuenta', e.target.value)}
                    />
                  </th>

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por pensiones"
                      placeholder="Buscar..."
                      value={filtros.pension}
                      onChange={(e) => actualizarFiltro('pension', e.target.value)}
                    />
                  </th>

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por importe"
                      placeholder="Buscar..."
                      value={filtros.importe}
                      onChange={(e) => actualizarFiltro('importe', e.target.value)}
                    />
                  </th>

                  <th>
                    <select
                      style={inputFiltroStyle}
                      aria-label="Filtrar por estatus actual"
                      value={filtros.estatus}
                      onChange={(e) => actualizarFiltro('estatus', e.target.value)}
                    >
                      <option value="">Todos</option>
                      <option value="pendiente">Pendiente</option>
                      <option value="entregada">Entregada</option>
                      <option value="sustituida">Sustituida</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                  </th>

                  <th></th>

                  <th>
                    <input
                      style={inputFiltroStyle}
                      aria-label="Filtrar por fecha de entrega o quién entregó"
                      placeholder="Fecha o quien entregó..."
                      value={filtros.fechaEntrega}
                      onChange={(e) => actualizarFiltro('fechaEntrega', e.target.value)}
                    />
                  </th>

                  <th></th>
                  <th></th>
                  <th></th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {registrosPagina.map((reg, index) => {
                  const idRegister = obtenerId(reg);
                  const estatusActual = obtenerEstatus(reg);
                  const nombreEstatus = obtenerNombreEstatus(estatusActual);
                  const nombreCompleto = obtenerNombreCompleto(reg) || '-';
                  const numEmp = obtenerNumeroEmpleado(reg) || '-';
                  const enlace = obtenerEnlace(reg);
                  const cuenta = obtenerCuenta(reg);
                  const pension = obtenerPension(reg);
                  const fechaEntregaRaw = obtenerFechaEntrega(reg);
                  const fechaEntregaFormateada = formatearFechaEntrega(fechaEntregaRaw);
                  const entregadoPor = obtenerEntregadoPor(reg);

                  const importeRaw = obtenerImporte(reg);
                  const importeFormateado =
                    importeRaw !== '' && importeRaw !== null && !Number.isNaN(Number(importeRaw))
                      ? Number(importeRaw).toLocaleString('es-MX', {
                          style: 'currency',
                          currency: 'MXN',
                        })
                      : importeRaw || '-';

                  const documentosAsociados =
                    idRegister !== undefined && idRegister !== null
                      ? documentosPorRegistro[String(idRegister)] ?? reg.documentos ?? []
                      : reg.documentos ?? [];

                  const docsRechazados = obtenerDocumentosRechazados(documentosAsociados);
                  const tieneRechazados = docsRechazados.length > 0;

                  const porcentaje = obtenerPorcentajeRegistro(
                    documentosAsociados,
                    estatusActual
                  );

                  const colorEstatus =
                    estatusActual === 2
                      ? { backgroundColor: '#d4edda', color: '#155724' }
                      : estatusActual === 3
                        ? { backgroundColor: '#dbeafe', color: '#1e40af' }
                        : estatusActual === 4
                          ? { backgroundColor: '#f8d7da', color: '#721c24' }
                          : { backgroundColor: '#fff3cd', color: '#856404' };

                  return (
                    <tr
                      key={idRegister ?? `${numEmp}-${inicio + index}`}
                      className={index % 2 === 0 ? 'gestor-tr-even' : 'gestor-tr-odd'}
                    >
                      <td className="gestor-td-center">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar formatos de ${nombreCompleto}`}
                          checked={
                            idRegister !== undefined &&
                            seleccionadosIds.has(String(idRegister))
                          }
                          onChange={() => cambiarSeleccion(idRegister)}
                          style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                        />
                      </td>

                      <td className="gestor-td gestor-num-emp">{numEmp}</td>
                      <td className="gestor-td">{nombreCompleto}</td>

                      {idType !== 3 && <td className="gestor-td">{enlace || '-'}</td>}

                      {idType === 1 && (
                        <td className="gestor-td">{obtenerOrigen(reg) || '-'}</td>
                      )}
                      <td className="gestor-td gestor-mono">{cuenta || '-'}</td>
                      <td className="gestor-td">{pension || 'N/A'}</td>
                      <td className="gestor-td">{importeFormateado}</td>

                      <td className="gestor-td-center">
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            ...colorEstatus,
                          }}
                        >
                          {nombreEstatus}
                        </span>
                      </td>

                      <td className="gestor-td-center">
                        <BarraPorcentaje porcentaje={porcentaje} />
                        {tieneRechazados && (
                          <div
                            style={{
                              marginTop: '6px',
                              padding: '4px 8px',
                              backgroundColor: '#fef2f2',
                              border: '1px solid #fecaca',
                              color: '#991b1b',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 600,
                              lineHeight: 1.3,
                            }}
                            title={docsRechazados
                              .map(
                                (d) =>
                                  d.observacion ||
                                  d.OBSERVACION ||
                                  d.document ||
                                  'Documento rechazado'
                              )
                              .join(' | ')}
                          >
                            ⚠️ {docsRechazados.length}{' '}
                            {docsRechazados.length === 1
                              ? 'doc. rechazado: requiere revisión o recarga'
                              : 'docs. rechazados: requieren revisión o recarga'}
                          </div>
                        )}
                      </td>

                      <td className="gestor-td-center" style={{ fontSize: '12px' }}>
                        <div>{fechaEntregaFormateada}</div>
                        {entregadoPor && (
                          <div
                            style={{
                              marginTop: '3px',
                              color: '#4b5563',
                              fontSize: '11px',
                            }}
                          >
                            Entregó: <strong>{entregadoPor}</strong>
                          </div>
                        )}
                      </td>

                      <td className="gestor-td-center">
                        {cuenta ? (
                          <button
                            type="button"
                            onClick={() => abrirFormato(idRegister)}
                            style={{
                              padding: '5px 10px',
                              fontSize: '11px',
                              backgroundColor: '#0284c7',
                              color: '#fff',
                              border: '1px solid #0284c7',
                              borderRadius: '4px',
                              cursor: 'pointer',
                            }}
                          >
                            📄 Descargar
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>

                      <td className="gestor-td-center">
                        <select
                          aria-label={`Cambiar estatus de ${nombreCompleto}`}
                          value={Number.isNaN(estatusActual) ? '' : String(estatusActual)}
                          onChange={(e) => {
                            if (idRegister !== undefined && idRegister !== null) {
                              void handleCambiarEstatus(idRegister, Number(e.target.value));
                            }
                          }}
                          disabled={idRegister === undefined || idRegister === null}
                        >
                          <option value="" disabled>
                            Selecciona estatus
                          </option>
                          <option value="1">Pendiente</option>
                          <option value="2">Entregada</option>
                          <option value="3">Sustituida</option>
                          <option value="4">Cancelada</option>
                        </select>
                      </td>

                      <td className="gestor-td-center">
                        <button
                          type="button"
                          className="btn-primary"
                          style={{
                            backgroundColor: tieneRechazados ? '#dc2626' : '#0284c7',
                            fontSize: '11px',
                            padding: '5px 8px',
                          }}
                          onClick={() => setModalDocsRegisterId(idRegister ?? null)}
                          disabled={idRegister === undefined || idRegister === null}
                        >
                          {tieneRechazados ? '⚠️ Revisar / Subir Anexos' : '📁 Ver / Subir Anexos'}
                        </button>
                      </td>

                      <td className="gestor-td-center">
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => setRegistroTarjetas(reg)}
                          disabled={idRegister === undefined || idRegister === null}
                        >
                          Administrar Tarjeta
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {registrosFiltrados.length === 0 && (
                  <tr>
                    <td
                      colSpan={
                        12 +
                        (idType !== 3 ? 1 : 0) +
                        (idType === 1 ? 1 : 0) +
                        1
                      }
                      className="gestor-empty-row"
                    >
                      No se encontraron registros con los filtros seleccionados.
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
              gap: '12px',
              flexWrap: 'wrap',
              padding: '12px',
            }}
          >
            <span>
              {registrosFiltrados.length === 0
                ? 'Sin resultados'
                : `Mostrando ${inicio + 1}–${
                    esTodos
                      ? registrosFiltrados.length
                      : Math.min(inicio + cantidadPorPagina, registrosFiltrados.length)
                  } de ${registrosFiltrados.length}`}
            </span>

            <label>
              Filas por página:{' '}
              <select
                value={porPagina}
                onChange={(e) => {
                  const val = e.target.value;
                  setPorPagina(val === 'all' ? 'all' : Number(val));
                  setPagina(1);
                }}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value="all">Todos</option>
              </select>
            </label>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
                disabled={pagina === 1}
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
                disabled={pagina >= totalPaginas}
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      )}

      {modalDocsRegisterId && (() => {
  const registroModal = registros.find(
    (r) => String(obtenerId(r)) === String(modalDocsRegisterId)
  );
  const numEmpModal = registroModal ? obtenerNumeroEmpleado(registroModal) : '';

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: '8px',
          padding: '20px',
          maxWidth: '650px',
          width: '90%',
          maxHeight: '85vh',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '15px',
          }}
        >
          <h2>Documentos Anexos (Registro #{modalDocsRegisterId})</h2>
          <button
            type="button"
            onClick={() => setModalDocsRegisterId(null)}
            style={{ border: 'none', background: 'none', fontSize: '18px', cursor: 'pointer' }}
          >
            ✖
          </button>
        </div>

        <SeccionDocumentosAnexos
          idRegister={modalDocsRegisterId}
          idType={idType}
          numeroEmpleado={numEmpModal}
          onDocumentosChange={handleDocumentosChange}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setModalDocsRegisterId(null)}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
})()}
   </div>
  );
}