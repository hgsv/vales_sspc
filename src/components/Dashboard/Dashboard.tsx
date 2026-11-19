import React, { useEffect, useState } from 'react';
import styles from './Dashboard.module.css';
import { API_ENDPOINTS } from '../../config/api';
import { GestorView } from '../gestor/gestorView';
import { EstatusValesView } from '../admin/EstatusValesView';
import { UsersView } from '../admin/UsersView';
import { ReportsView } from '../admin/ReportsView';
import { CardsView } from '../tarjetas/CardsView';

import TexturaRoja from '../../images/textura-roja.png';
import TexturaClara from '../../images/textura-roja2.png';

interface DashboardProps {
  onLogout: () => void;
}

export function Dashboard({ onLogout }: DashboardProps) {
  const [user, setUser] = useState({
    firstName: 'Usuario',
    lastName: '',
    middleName: '',
    email: '',
    nivel: '',
    unidad: '',
    origen: '',
    idType: null as number | null,
  });

  const [roleName, setRoleName] = useState('Usuario');
  const [activeTab, setActiveTab] = useState('vales');
  const [descargandoLineamientos, setDescargandoLineamientos] = useState(false);
  const [descargandoInstructivos, setDescargandoInstructivos] = useState(false);
  const [loadingUser, setLoadingUser] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      const token = localStorage.getItem('auth_token');

      if (!token) {
        setLoadingUser(false);
        return;
      }

      try {
        const response = await fetch(`${API_ENDPOINTS.MAIN}/profile`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 401) {
          localStorage.removeItem('auth_token');
          onLogout();
          return;
        }

        if (!response.ok) {
          throw new Error('No se pudo obtener la información del perfil');
        }

        const data = await response.json();
        const u = data.user ? data.user : data;

        const firstName = u.firstname || 'Usuario';
        const lastName = u.lastname || '';
        const middleName = u.middlename || '';
        const email = u.email || '';
        const nivel = u.nivel || '';
        const unidad = u.unidad || '';
        const origen = u.origen || '';

        const numericIdType =
          u.idtype !== null && u.idtype !== undefined
            ? Number(u.idtype)
            : null;

        setUser({
          firstName,
          lastName,
          middleName,
          email,
          nivel,
          unidad,
          origen,
          idType: numericIdType,
        });

        setActiveTab(numericIdType === 1 ? 'control-vales' : 'vales');

        switch (numericIdType) {
          case 1:
            setRoleName('Administrador');
            break;
          case 2:
            setRoleName('Gestor de Prestaciones');
            break;
          case 3:
            setRoleName('Enlace');
            break;
          default:
            setRoleName('Enlace');
            break;
        }
      } catch (error) {
        console.error('Error al consultar el perfil en el backend:', error);
      } finally {
        setLoadingUser(false);
      }
    };

    fetchUserData();
  }, [onLogout]);

  const descargarArchivoPdf = async (
    endpoint: string,
    mensajeError: string,
    setLoading: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`${API_ENDPOINTS.MAIN}${endpoint}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/pdf, application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || mensajeError);
      }

      const blob = await response.blob();
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(pdfBlob);

      window.open(url, '_blank');

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 10000);
    } catch (error) {
      console.error('Error:', error);
      alert(error instanceof Error ? error.message : 'No se pudo abrir el archivo.');
    } finally {
      setLoading(false);
    }
  };

  const descargarLineamientos = () =>
    descargarArchivoPdf(
      '/lineamientos/descargar',
      'Error al cargar el archivo de lineamientos.',
      setDescargandoLineamientos
    );

  const descargarInstructivos = () =>
    descargarArchivoPdf(
      '/instructivos/descargar',
      'Error al cargar el archivo de instructivos.',
      setDescargandoInstructivos
    );

  const fullName =
    `${user.firstName} ${user.lastName} ${user.middleName}`.trim();

  return (
    <div
      className={styles.dashboardContainer}
      style={{ '--bg-claro': `url(${TexturaClara})` } as React.CSSProperties}
    >
      <aside
        className={styles.sidebar}
        style={{ '--bg-rojo': `url(${TexturaRoja})` } as React.CSSProperties}
      >
        <div>
          <div className={styles.sidebarHeader}>
            <h2>Panel {roleName}</h2>
            <p className={styles.systemName}>
              Medida de fin de año {new Date().getFullYear()}
            </p>
          </div>

          <div className={styles.userInfoCard}>
            <div className={styles.userDetails}>
              <span className={styles.userName} title={fullName}>
                {loadingUser ? 'Cargando...' : fullName}
              </span>
              <span className={styles.userRole}>{roleName}</span>
            </div>
          </div>

          <nav className={styles.navMenu}>
            {user.idType === 2 && (
              <button
                className={`${styles.navItem} ${activeTab === 'vales' ? styles.active : ''}`}
                onClick={() => setActiveTab('vales')}
              >
                Selección de personal autorizado
              </button>
            )}

            {user.idType !== 2 && (
              <button
                className={`${styles.navItem} ${activeTab === 'control-vales' ? styles.active : ''}`}
                onClick={() => setActiveTab('control-vales')}
              >
                Control y Estatus
              </button>
            )}

            {user.idType === 1 && (
              <button
                className={`${styles.navItem} ${activeTab === 'tarjetas' ? styles.active : ''}`}
                onClick={() => setActiveTab('tarjetas')}
              >
                Tarjetas
              </button>
            )}

            <button
              className={`${styles.navItem} ${activeTab === 'reportes' ? styles.active : ''}`}
              onClick={() => setActiveTab('reportes')}
            >
              Reportes
            </button>

            {user.idType === 1 && (
              <button
                className={`${styles.navItem} ${activeTab === 'usuarios' ? styles.active : ''}`}
                onClick={() => setActiveTab('usuarios')}
              >
                Usuarios
              </button>
            )}
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <button onClick={onLogout} className={styles.logoutButton}>
            Cerrar Sesión
          </button>
        </div>
      </aside>

      <main className={styles.mainContent}>
        <header className={styles.topHeader}>
          <h1>HOLA, {loadingUser ? '...' : user.firstName}</h1>

          <div className={styles.headerBadges} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {user.unidad && (
              <span className={styles.unitBadge}>Unidad: {user.unidad}</span>
            )}
            {user.nivel && (
              <span className={styles.levelBadge}>Nivel: {user.nivel}</span>
            )}
            <button
              type="button"
              onClick={descargarLineamientos}
              disabled={descargandoLineamientos}
              style={{
                backgroundColor: '#248d50',
                color: '#ffffff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '20px',
                fontSize: '18px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                transition: 'background-color 0.2s',
              }}
            >
              {descargandoLineamientos ? 'Descargando...' : 'Consultar Lineamientos'}
            </button>

            <button
              type="button"
              onClick={descargarInstructivos}
              disabled={descargandoInstructivos}
              style={{
                backgroundColor: '#1d6fa5',
                color: '#ffffff',
                border: 'none',
                padding: '8px 14px',
                borderRadius: '20px',
                fontSize: '18px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                transition: 'background-color 0.2s',
              }}
            >
              {descargandoInstructivos ? 'Descargando...' : 'Consultar Instructivos'}
            </button>
          </div>
        </header>

        <section className={styles.contentBody}>
          {activeTab === 'vales' && user.idType === 2 && (
            <GestorView origenUsuario={user.origen} />
          )}

          {activeTab === 'control-vales' && user.idType !== 2 && (
            <EstatusValesView idType={user.idType} />
          )}

          {activeTab === 'tarjetas' && user.idType === 1 && <CardsView />}

          {activeTab === 'reportes' && <ReportsView />}

          {activeTab === 'usuarios' && user.idType === 1 && <UsersView />}
        </section>
      </main>
    </div>
  );
}