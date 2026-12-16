import { useCallback, useEffect, useState } from 'react';
import { API_ENDPOINTS } from '../../config/api';
import Swal from 'sweetalert2';

interface SeccionDocumentosAnexosProps {
  idRegister: number | string;
  idType?: number | null;
  numeroEmpleado?: string | number | null;
  onDocumentosChange?: (idRegister: number | string, docs: Documento[]) => void;
}

interface Documento {
  idDocument?: number | string;
  iddocument?: number | string;
  IDDOCUMENT?: number | string;
  document?: string;
  idTypeDocument?: number | string;
  IDTYPEDOCUMENT?: number | string;
  idtypedocument?: number | string;
  idRegister?: number | string;
  status?: number | string;
  observacion?: string | null;
  OBSERVACION?: string | null;
  url?: string;
}

interface TypeDocument {
  idTypeDocument?: number | string;
  IDTYPEDOCUMENT?: number | string;
  idtypedocument?: number | string;
  nameType?: string;
  NAMETYPE?: string;
  nametype?: string;
}

interface DocumentoInstructivo {
  id: string;
  titulo: string;
  url: string;
  descripcion: string;
}

const MAX_FILE_SIZE_MB = 4;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export function SeccionDocumentosAnexos({
  idRegister,
  idType,
  numeroEmpleado,
  onDocumentosChange,
}: SeccionDocumentosAnexosProps) {
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [tiposDocumento, setTiposDocumento] = useState<TypeDocument[]>([]);
  const [idTypeDocumentSelected, setIdTypeDocumentSelected] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [procesandoId, setProcesandoId] = useState<number | string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [visualizandoId, setVisualizandoId] = useState<number | string | null>(null);

  const token = localStorage.getItem('auth_token');

const empleadoLimpio = numeroEmpleado ? String(numeroEmpleado).trim() : '';
const urlReciboNomina = empleadoLimpio
  ? `${API_ENDPOINTS.MAIN}/lineamientos/recibo-nomina?numeroEmpleado=${encodeURIComponent(
      empleadoLimpio
    )}`
  : '';

  const instructivoNomina: DocumentoInstructivo = {
    id: 'lineamiento-recibo-nomina',
    titulo: 'Recibo de nómina',
    url: urlReciboNomina,
    descripcion: 'Lineamiento / instructivo de consulta',
  };

  const actualizarDocumentos = useCallback(
    (nextDocs: Documento[]) => {
      setDocumentos(nextDocs);
      onDocumentosChange?.(idRegister, nextDocs);
    },
    [idRegister, onDocumentosChange]
  );

  const obtenerIdTipoCatalogo = (tipo: TypeDocument) =>
    String(tipo.idTypeDocument ?? tipo.IDTYPEDOCUMENT ?? tipo.idtypedocument ?? '');

  const obtenerNombreTipoCatalogo = (tipo: TypeDocument) =>
    String(tipo.nameType ?? tipo.NAMETYPE ?? tipo.nametype ?? 'Sin nombre');

  const obtenerIdTipoDeDoc = (doc: Documento) =>
    Number(doc.idTypeDocument ?? doc.IDTYPEDOCUMENT ?? doc.idtypedocument ?? 0);

  const obtenerObservacionDoc = (doc: Documento) =>
    String(doc.observacion ?? doc.OBSERVACION ?? '').trim();

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const resTipos = await fetch(`${API_ENDPOINTS.MAIN}/gestor/tipos-documentos`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      const dataTipos = await resTipos.json();
      let listaTipos: TypeDocument[] = [];
      if (resTipos.ok && dataTipos.status) {
        listaTipos = dataTipos.data || [];
        setTiposDocumento(listaTipos);

        if (listaTipos.length > 0 && !idTypeDocumentSelected) {
          setIdTypeDocumentSelected(obtenerIdTipoCatalogo(listaTipos[0]));
        }
      }

      const resDocs = await fetch(
        `${API_ENDPOINTS.MAIN}/gestor/documentos/registro/${idRegister}`,
        {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        }
      );
      const dataDocs = await resDocs.json();
      if (resDocs.ok && dataDocs.status) {
        actualizarDocumentos(dataDocs.data || []);
      }
    } catch (err) {
      console.error('Error al cargar datos de documentos:', err);
    } finally {
      setLoading(false);
    }
  }, [idRegister, token, idTypeDocumentSelected, actualizarDocumentos]);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const validarArchivoPdf = (file: File): boolean => {
    const esPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!esPdf) {
      Swal.fire({
        icon: 'error',
        title: 'Formato no permitido',
        text: 'Solo se permiten archivos en formato PDF.',
        confirmButtonColor: '#800020',
      });
      return false;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      Swal.fire({
        icon: 'error',
        title: 'Archivo demasiado pesado',
        text: `El archivo excede el tamaño máximo permitido de ${MAX_FILE_SIZE_MB} MB.`,
        confirmButtonColor: '#800020',
      });
      return false;
    }

    return true;
  };

  const handleSeleccionarArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0] || null;
    e.target.value = '';
    if (!archivo) return;

    if (!validarArchivoPdf(archivo)) {
      setSelectedFile(null);
      return;
    }

    setSelectedFile(archivo);
  };

  const handleSubirDocumento = async () => {
    if (!selectedFile) return;

    if (!validarArchivoPdf(selectedFile)) {
      setSelectedFile(null);
      return;
    }

    const idTipoInt = Number(idTypeDocumentSelected);
    if (!idTypeDocumentSelected || !Number.isInteger(idTipoInt) || idTipoInt <= 0) {
      alert('Por favor selecciona una clasificación válida.');
      return;
    }

    const formData = new FormData();
    formData.append('idRegister', String(idRegister));
    formData.append('idTypeDocument', String(idTipoInt));
    formData.append('archivo', selectedFile);

    setSubiendo(true);
    try {
      const res = await fetch(`${API_ENDPOINTS.MAIN}/gestor/documentos/cargar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.status) {
        await Swal.fire({
          icon: 'success',
          title: 'Éxito',
          text: 'Documento clasificado y cargado correctamente.',
          confirmButtonColor: '#800020',
        });
        setSelectedFile(null);
        await cargarDatos();
      } else {
        alert(data.message || 'Error al subir documento.');
      }
    } catch (error) {
      console.error('Error al cargar archivo:', error);
      alert('Error de conexión al subir el archivo.');
    } finally {
      setSubiendo(false);
    }
  };

  const handleVisualizarDocumento = async (
    urlDocumento: string | undefined,
    docId: number | string
  ) => {
    if (!urlDocumento) {
      Swal.fire({
        icon: 'info',
        title: 'Sin número de empleado',
        text: 'No se cuenta con un número de empleado para consultar el recibo de nómina.',
        confirmButtonColor: '#800020',
      });
      return;
    }

    setVisualizandoId(docId);
    try {
      const response = await fetch(urlDocumento, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/pdf, application/json, image/jpeg, image/png',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'No se pudo cargar el archivo para visualizar.');
      }

      const blob = await response.blob();
      const contentType = response.headers.get('content-type') || 'application/pdf';
      const fileBlob = new Blob([blob], { type: contentType });

      const blobUrl = window.URL.createObjectURL(fileBlob);
      window.open(blobUrl, '_blank');

      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
      }, 15000);
    } catch (error) {
      console.error('Error al visualizar:', error);
      Swal.fire({
        icon: 'error',
        title: 'No disponible',
        text:
          error instanceof Error
            ? error.message
            : 'Ocurrió un error al intentar abrir el documento.',
        confirmButtonColor: '#800020',
      });
    } finally {
      setVisualizandoId(null);
    }
  };

  const handleCambiarEstatusDocumento = async (
    idDocument: number | string,
    nuevoStatus: number
  ) => {
    let observacion: string | null = null;

    if (nuevoStatus === 0) {
      const result = await Swal.fire({
        title: 'Motivo de rechazo',
        text: 'Escribe la observación por la cual se rechaza este documento:',
        input: 'textarea',
        inputPlaceholder: 'Ingresa la observación...',
        inputAttributes: {
          maxlength: '1000',
          'aria-label': 'Motivo de rechazo',
        },
        showCancelButton: true,
        confirmButtonText: 'Rechazar documento',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#ca8a04',
        inputValidator: (value) => {
          if (!value || !value.trim()) {
            return 'Debes ingresar una observación para rechazar el documento.';
          }
          return null;
        },
      });

      if (!result.isConfirmed) return;
      observacion = String(result.value).trim();
    }

    setProcesandoId(idDocument);
    try {
      const res = await fetch(`${API_ENDPOINTS.MAIN}/admin/documentos/${idDocument}/estatus`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        body: JSON.stringify({
          status: nuevoStatus,
          observacion,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status) {
        const obsGuardada =
          nuevoStatus === 0
            ? (data.data?.OBSERVACION ?? data.data?.observacion ?? observacion)
            : null;

        const nextDocs = documentos.map((d) => {
          const currentId = String(d.idDocument ?? d.iddocument ?? d.IDDOCUMENT);
          if (currentId === String(idDocument)) {
            return {
              ...d,
              status: nuevoStatus,
              observacion: obsGuardada,
              OBSERVACION: obsGuardada,
            };
          }
          return d;
        });

        actualizarDocumentos(nextDocs);
      } else {
        alert(data.message || 'No se pudo actualizar el estatus del documento.');
      }
    } catch (err) {
      console.error('Error al actualizar estatus:', err);
    } finally {
      setProcesandoId(null);
    }
  };

  const handleEliminarDocumento = async (idDocument: number | string | undefined) => {
    if (!idDocument) return;

    const confirm = await Swal.fire({
      title: '¿Eliminar documento?',
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    });

    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`${API_ENDPOINTS.MAIN}/gestor/documentos/${idDocument}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.status) {
        const nextDocs = documentos.filter(
          (d) => String(d.idDocument ?? d.iddocument ?? d.IDDOCUMENT) !== String(idDocument)
        );
        actualizarDocumentos(nextDocs);
      } else {
        alert(data.message || 'No se pudo eliminar el documento.');
      }
    } catch (err) {
      console.error('Error al eliminar:', err);
    }
  };

  const obtenerNombreTipoPorId = (idTypeDoc: number) => {
    const tipo = tiposDocumento.find(
      (t) => Number(obtenerIdTipoCatalogo(t)) === Number(idTypeDoc)
    );
    return tipo ? obtenerNombreTipoCatalogo(tipo) : `Tipo #${idTypeDoc}`;
  };

  const todosAceptados =
    documentos.length > 0 && documentos.every((doc) => Number(doc.status ?? 0) === 1);

  return (
    <div className="gestor-card" style={{ marginTop: '15px' }}>
      <h3>Documentos Anexos y Clasificación</h3>

      {/* Documento por defecto: Recibo de nómina como lineamiento / instructivo de consulta */}
      <div
        style={{
          marginBottom: '16px',
          padding: '10px 14px',
          border: '1px solid #bfdbfe',
          backgroundColor: '#eff6ff',
          borderRadius: '6px',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af', marginBottom: '6px' }}>
          {instructivoNomina.descripcion}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: '#1f2937' }}>
              [{instructivoNomina.titulo}]
            </span>

            {empleadoLimpio && (
              <span style={{ fontSize: '12px', color: '#374151' }}>
                (Empleado: <strong>{empleadoLimpio}</strong>)
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                handleVisualizarDocumento(instructivoNomina.url, instructivoNomina.id)
              }
              disabled={visualizandoId === instructivoNomina.id}
              style={{
                background: 'none',
                border: 'none',
                color: '#0284c7',
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: 0,
                font: 'inherit',
                fontWeight: 500,
              }}
            >
              {visualizandoId === instructivoNomina.id ? 'Cargando...' : 'Visualizar Archivo'}
            </button>
          </div>

          <span
            style={{
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '11px',
              fontWeight: 'bold',
              backgroundColor: '#dbeafe',
              color: '#1e40af',
            }}
          >
            Solo consulta
          </span>
        </div>
      </div>

      {!todosAceptados ? (
        <div style={{ marginBottom: '15px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={idTypeDocumentSelected}
              onChange={(e) => setIdTypeDocumentSelected(e.target.value)}
              className="gestor-text-input"
              style={{ maxWidth: '220px' }}
            >
              {tiposDocumento.map((tipo, idx) => {
                const idVal = obtenerIdTipoCatalogo(tipo);
                const nombreVal = obtenerNombreTipoCatalogo(tipo);
                return (
                  <option key={idVal || idx} value={idVal}>
                    {nombreVal}
                  </option>
                );
              })}
            </select>

            <input
              type="file"
              id={`input-file-${idRegister}`}
              accept=".pdf,application/pdf"
              onChange={handleSeleccionarArchivo}
              style={{ display: 'none' }}
            />

            <label
              htmlFor={`input-file-${idRegister}`}
              className="btn-primary"
              style={{ cursor: 'pointer', backgroundColor: '#0284c7', margin: 0, padding: '8px 14px' }}
            >
              📁 Seleccionar Archivo
            </label>

            {selectedFile && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#f3f4f6',
                  padding: '6px 10px',
                  borderRadius: '6px',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 500 }}>{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={handleSubirDocumento}
                  disabled={subiendo}
                  className="btn-primary"
                  style={{ backgroundColor: '#16a34a', border: 'none', padding: '4px 10px', fontSize: '12px' }}
                >
                  {subiendo ? 'Guardando...' : '✅ Subir Anexo'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  style={{
                    backgroundColor: '#ef4444',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                  title="Cancelar"
                >
                  🗑️ Cancelar
                </button>
              </div>
            )}
          </div>

          <p
            style={{
              margin: '6px 0 0 0',
              color: '#dc2626',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            * Nota: Solo se permiten archivos en formato PDF y de 4 MB como máximo.
          </p>
        </div>
      ) : (
        <div
          style={{
            marginBottom: '15px',
            padding: '10px',
            backgroundColor: '#dcfce7',
            color: '#166534',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 'bold',
          }}
        >
          ✅ Todos los documentos anexos han sido aceptados. Ya no es posible cargar más archivos.
        </div>
      )}

      {loading ? (
        <p>Cargando documentos anexos...</p>
      ) : documentos.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {documentos.map((doc, index) => {
            const docId = doc.idDocument ?? doc.iddocument ?? doc.IDDOCUMENT ?? index;
            const idTipoDoc = obtenerIdTipoDeDoc(doc);
            const statusDoc = Number(doc.status ?? 0);
            const esAceptado = statusDoc === 1;
            const estaAbriendo = visualizandoId === docId;
            const observacionTexto = obtenerObservacionDoc(doc);

            return (
              <div
                key={String(docId)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '6px',
                  backgroundColor: '#fff',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 'bold', color: '#374151' }}>
                      [{obtenerNombreTipoPorId(idTipoDoc)}]
                    </span>

                    <button
                      type="button"
                      onClick={() => handleVisualizarDocumento(doc.url, docId)}
                      disabled={estaAbriendo}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#0284c7',
                        textDecoration: 'underline',
                        cursor: 'pointer',
                        padding: 0,
                        font: 'inherit',
                        fontWeight: 500,
                      }}
                    >
                      {estaAbriendo ? 'Cargando...' : 'Visualizar Archivo'}
                    </button>

                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        backgroundColor: esAceptado ? '#dcfce7' : '#fee2e2',
                        color: esAceptado ? '#166534' : '#991b1b',
                      }}
                    >
                      {esAceptado ? 'Aceptado (1)' : 'Pendiente / No aceptado (0)'}
                    </span>
                  </div>

                  {!esAceptado && observacionTexto && (
                    <span style={{ fontSize: '12px', color: '#991b1b' }}>
                      <strong>Observación:</strong> {observacionTexto}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {idType === 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCambiarEstatusDocumento(docId, 1)}
                        disabled={procesandoId === docId || esAceptado}
                        style={{
                          backgroundColor: '#16a34a',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          fontSize: '11px',
                          fontWeight: 'bold',
                        }}
                      >
                        Aceptar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCambiarEstatusDocumento(docId, 0)}
                        disabled={procesandoId === docId || (!esAceptado && Boolean(observacionTexto))}
                        style={{
                          backgroundColor: '#ca8a04',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '4px 8px',
                          cursor: 'pointer',
                          fontSize: '11px',
                          fontWeight: 'bold',
                        }}
                      >
                        Rechazar
                      </button>
                    </>
                  )}

                  {!esAceptado && (
                    <button
                      type="button"
                      onClick={() => handleEliminarDocumento(docId)}
                      style={{
                        backgroundColor: '#dc2626',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '4px 8px',
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: 'bold',
                      }}
                    >
                      🗑️ Eliminar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p style={{ fontSize: '13px', color: '#6b7280', margin: 0 }}>No hay documentos anexos clasificados.</p>
      )}
    </div>
  );
}

