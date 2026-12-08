import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import ReactMarkdown from 'react-markdown';
import { Chart as ChartJS, Filler, LineElement, PointElement, RadialLinearScale, Tooltip } from 'chart.js';
import { Radar } from 'react-chartjs-2';
import { Layout } from '../components/common/Layout';
import { EMPRENDEDOR_MENU_ITEMS } from '../constants/emprendedorMenu';
import { useAuth } from '../hooks/useAuth';
import { api } from '../services/api';
import { supabase } from '../services/supabaseClient';

ChartJS.register(Filler, LineElement, PointElement, RadialLinearScale, Tooltip);

const areas = [
    { campo: 'puntaje_cf', sigla: 'CF', nombre: 'Costos y Finanzas' },
    { campo: 'puntaje_gp', sigla: 'GP', nombre: 'Gestión y Planificación' },
    { campo: 'puntaje_m', sigla: 'M', nombre: 'Marketing' },
    { campo: 'puntaje_v', sigla: 'V', nombre: 'Ventas' },
    { campo: 'puntaje_tp', sigla: 'TP', nombre: 'Tecnología' },
    { campo: 'puntaje_rh', sigla: 'RH', nombre: 'Recursos Humanos' },
    { campo: 'puntaje_ec', sigla: 'EC', nombre: 'Economía del Cuidado' },
] as const;

type Calificaciones = Record<typeof areas[number]['campo'] | 'puntaje_total', number | null> & {
    id_diagnostico: number;
    fecha_inicio: string | null;
    recomendaciones: string | null;
};

type Estado =
    | { tipo: 'cargando' }
    | { tipo: 'error'; mensaje: string }
    | { tipo: 'listo'; historial: Calificaciones[] };

const formatoNota = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
const formatoFecha = new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeZone: 'America/La_Paz' });
const tarjeta = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6';

function Nota({ valor }: { valor: number | null }) {
    return valor === null ? <span className="text-sm font-medium text-slate-500">Sin nota</span> : (
        <>{formatoNota.format(valor)} <span className="text-sm font-medium text-slate-500">/ 100</span></>
    );
}

export const CalificacionesEmprendedor = () => {
    const { logout } = useAuth();
    const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
    const [intento, setIntento] = useState(0);
    const [seleccion, setSeleccion] = useState(0);

    useEffect(() => {
        const controlador = new AbortController();
        const cargarCalificaciones = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (controlador.signal.aborted) return;
                if (!session) {
                    setEstado({ tipo: 'error', mensaje: 'Vuelve a iniciar sesión para ver tus calificaciones.' });
                    return;
                }

                const { data } = await api.get<Calificaciones[]>('/diagnostico/mis-calificaciones/historial', {
                    headers: { Authorization: `Bearer ${session.access_token}` },
                    signal: controlador.signal,
                });
                if (!controlador.signal.aborted) {
                    setSeleccion(0);
                    setEstado({ tipo: 'listo', historial: data });
                }
            } catch (error) {
                if (controlador.signal.aborted) return;
                const respuesta = isAxiosError(error) ? error.response : undefined;
                const detalle = respuesta?.data?.detail;
                const mensaje = (respuesta?.status === 401 || respuesta?.status === 403) && typeof detalle === 'string'
                    ? detalle
                    : 'No se pudieron cargar tus calificaciones.';
                setEstado({ tipo: 'error', mensaje });
            }
        };

        void cargarCalificaciones();
        return () => controlador.abort();
    }, [intento]);

    const historial = estado.tipo === 'listo' ? estado.historial : [];
    const calificaciones = historial[seleccion];

    return (
        <Layout menuItems={EMPRENDEDOR_MENU_ITEMS} onLogout={logout}>
            <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Calificaciones</h1>

                {estado.tipo === 'cargando' && <p role="status" className={tarjeta}>Cargando tus calificaciones…</p>}

                {estado.tipo === 'error' && (
                    <div className={tarjeta}>
                        <p role="alert" className="text-slate-700">{estado.mensaje}</p>
                        <button
                            type="button"
                            className="mt-2 min-h-11 font-semibold text-activa-dark-teal hover:underline"
                            onClick={() => {
                                setEstado({ tipo: 'cargando' });
                                setIntento(previo => previo + 1);
                            }}
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {estado.tipo === 'listo' && !calificaciones && (
                    <div className={tarjeta}>
                        <p className="text-slate-700">Tus calificaciones aparecerán cuando completes un diagnóstico.</p>
                        <Link to="/emprendedor/home" className="mt-2 inline-flex min-h-11 items-center font-semibold text-activa-dark-teal hover:underline">
                            Volver a Inicio
                        </Link>
                    </div>
                )}

                {calificaciones && (
                    <>
                        <div className={tarjeta}>
                            <label htmlFor="diagnostico-calificaciones" className="block font-semibold text-slate-700">
                                Diagnóstico
                            </label>
                            <select
                                id="diagnostico-calificaciones"
                                className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-activa-teal focus:ring-activa-teal sm:max-w-md"
                                value={seleccion}
                                onChange={event => setSeleccion(Number(event.target.value))}
                            >
                                {historial.map((diagnostico, indice) => (
                                    <option key={diagnostico.id_diagnostico} value={indice}>
                                        Diagnóstico {historial.length - indice}
                                        {diagnostico.fecha_inicio ? ` · ${formatoFecha.format(new Date(diagnostico.fecha_inicio))}` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <section className={`${tarjeta} border-l-4 border-l-activa-teal`}>
                            <h2 className="font-semibold text-slate-700">Calificación general</h2>
                            <p className="mt-1 text-3xl font-bold tabular-nums text-activa-dark-teal">
                                <Nota valor={calificaciones.puntaje_total} />
                            </p>
                        </section>

                        <section className={tarjeta}>
                            <h2 className="text-lg font-bold text-slate-900">Calificaciones por área</h2>
                            <div className="relative mx-auto mt-2 h-60 w-full max-w-sm sm:h-72">
                                <Radar
                                    role="img"
                                    aria-label="Gráfico radar de calificaciones por área. Los valores se detallan debajo."
                                    data={{
                                        labels: areas.map(area => area.sigla),
                                        datasets: [{
                                            label: 'Calificación',
                                            data: areas.map(area => calificaciones[area.campo]),
                                            borderColor: '#1E766F',
                                            backgroundColor: 'rgba(58, 173, 168, 0.20)',
                                            borderWidth: 2,
                                            pointBackgroundColor: '#1E766F',
                                            fill: 'origin',
                                        }],
                                    }}
                                    options={{
                                        responsive: true,
                                        maintainAspectRatio: false,
                                        plugins: { legend: { display: false } },
                                        scales: { r: { min: 0, max: 100, ticks: { stepSize: 25 } } },
                                    }}
                                />
                            </div>
                            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                                {areas.map(area => (
                                    <div key={area.campo} className="min-w-0 rounded-xl bg-slate-50 p-3">
                                        <dt className="break-words text-sm text-slate-700">{area.nombre} ({area.sigla})</dt>
                                        <dd className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                                            <Nota valor={calificaciones[area.campo]} />
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section className={tarjeta}>
                            <h2 className="text-lg font-bold text-slate-900">Recomendaciones</h2>
                            <div className="mt-3 break-words text-sm leading-relaxed text-slate-700 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:whitespace-pre-wrap [&_ul]:list-disc [&_ul]:pl-5 [&>*+*]:mt-3">
                                {calificaciones.recomendaciones?.trim() ? (
                                    <ReactMarkdown disallowedElements={['img']}>{calificaciones.recomendaciones}</ReactMarkdown>
                                ) : <p>No hay recomendaciones disponibles.</p>}
                            </div>
                        </section>
                    </>
                )}
            </div>
        </Layout>
    );
};
