import { Component } from '@angular/core';
import { finalize, forkJoin, Observable } from 'rxjs';

import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { ReportsService } from '../../core/services/report.service';


type ReportType =
  | 'empleados'
  | 'dependencias'
  | 'actividades'
  | 'ausencias'
  | 'mensual';

type Registro = Record<string, any>;

@Component({
  selector: 'app-reports',
  standalone: false,
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.scss']
})
export class ReportsComponent {

  descargando: ReportType | null = null;
  error = '';
  descargaExitosa = '';

  constructor(
    private reportsService: ReportsService
  ) {}

  // Convierte la respuesta del backend en una lista.
  private obtenerLista(respuesta: unknown): Registro[] {

    if (Array.isArray(respuesta)) {
      return respuesta;
    }

    if (
      respuesta !== null &&
      typeof respuesta === 'object'
    ) {
      const datos = respuesta as Registro;

      if (Array.isArray(datos['content'])) {
        return datos['content'];
      }

      if (Array.isArray(datos['data'])) {
        return datos['data'];
      }
    }
    return [];
  }

  // Convierte valores en texto.
  private texto(valor: unknown): string {

    if (valor === null || valor === undefined || valor === '') {
      return 'No registrado';
    }

    if (typeof valor === 'object') {
      const objeto = valor as Registro;
      const nombre =
        objeto['nombre'] ??
        objeto['nombres'] ??
        objeto['label'] ??
        objeto['name'];

      if (typeof nombre === 'string' || typeof nombre === 'number') {
        return String(nombre);
      }

      return 'No registrado';
    }

    return String(valor);
  }

  // Crea el encabezado de cada PDF.
  private crearDocumento(titulo: string): jsPDF {

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(19);
    pdf.setTextColor(20, 55, 105);

    pdf.text('EPQ', 14, 18);

    pdf.setFontSize(15);
    pdf.text(titulo, 14, 29);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(90, 90, 90);

    pdf.text(
      `Fecha de generación: ${new Date().toLocaleDateString('es-CO')}`,
      14,
      37
    );

    return pdf;
  }

  // Genera un PDF con una tabla.
  private generarTabla(
    titulo: string,
    columnas: string[],
    filas: string[][],
    nombreArchivo: string
  ): void {

    const pdf = this.crearDocumento(titulo);

    autoTable(pdf, {
      startY: 44,
      head: [columnas],
      body: filas.length > 0
        ? filas
        : [[
            'No hay registros disponibles',
            ...columnas.slice(1).map(() => '')
          ]],
      theme: 'grid',

      headStyles: {
        fillColor: [20, 55, 105],
        textColor: [255, 255, 255]
      },

      styles: {
        fontSize: 8,
        cellPadding: 3,
        overflow: 'linebreak'
      },

      margin: {
        left: 14,
        right: 14
      }
    });

    if (typeof window === 'undefined' || typeof URL === 'undefined') {
      throw new Error('La descarga requiere un navegador.');
    }

    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');

    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.rel = 'noopener';
    enlace.style.display = 'none';

    document.body.appendChild(enlace);

    try {
      enlace.click();
    } finally {
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  // Ejecuta una consulta y gestiona errores.
  private ejecutar(
    tipo: ReportType,
    consulta: Observable<unknown>,
    procesar: (datos: unknown) => void
  ): void {

    if (this.descargando !== null) {
      return;
    }

    this.error = '';
    this.descargaExitosa = '';
    this.descargando = tipo;

    consulta.pipe(
      finalize(() => {
        this.descargando = null;
      })
    ).subscribe({

      next: respuesta => {

        try {
          procesar(respuesta);
          this.descargaExitosa = 'El archivo PDF se descargó correctamente.';
        } catch {
          this.error =
            'No fue posible generar el informe.';
        }

      },

      error: () => {
        this.error =
          'No fue posible consultar los datos. Revisa la conexión con el backend.';

      }

    });
  }

  // =====================================
  // INFORME DE EMPLEADOS
  // =====================================

  downloadEmployeesReport(): void {

    this.ejecutar(
      'empleados',
      this.reportsService.getEmployees(),
      respuesta => {

        const empleados = this.obtenerLista(respuesta);

        const filas = empleados.map(e => [
          this.texto(e['id']),
          this.texto(e['nombre'] ?? e['nombres']),
          this.texto(e['apellido'] ?? e['apellidos']),
          this.texto(e['documento']),
          this.texto(e['email'] ?? e['correo']),
          this.texto(e['dependencia']?.['nombre'])
        ]);

        this.generarTabla(
          'Informe de empleados',
          [
            'ID',
            'Nombres',
            'Apellidos',
            'Documento',
            'Correo',
            'Dependencia'
          ],
          filas,
          'EPQ_Empleados.pdf'
        );

      }
    );
  }

  // =====================================
  // INFORME DE DEPENDENCIAS
  // =====================================

  downloadDependenciesReport(): void {

    this.ejecutar(
      'dependencias',

      forkJoin({
        dependencias: this.reportsService.getDependencies(),
        empleados: this.reportsService.getEmployees()
      }),

      respuesta => {

        const datos = respuesta as Registro;

        const dependencias = this.obtenerLista(
          datos['dependencias']
        );

        const empleados = this.obtenerLista(
          datos['empleados']
        );

        const filas = dependencias.map(d => {

          const cantidad = empleados.filter(e => {

            const idDependencia =
              e['dependencia']?.['id'] ??
              e['dependenciaId'];

            return (
              idDependencia != null &&
              String(idDependencia) === String(d['id'])
            );

          }).length;

          return [
            this.texto(d['id']),
            this.texto(d['nombre']),
            String(cantidad)
          ];

        });

        this.generarTabla(
          'Informe de dependencias',
          [
            'ID',
            'Dependencia',
            'Número de empleados'
          ],
          filas,
          'EPQ_Dependencias.pdf'
        );

      }
    );
  }

  // =====================================
  // INFORME DE ACTIVIDADES
  // =====================================

  downloadActivitiesReport(): void {

    this.ejecutar(
      'actividades',
      this.reportsService.getActivities(),
      respuesta => {

        const actividades = this.obtenerLista(respuesta);

        const filas = actividades.map(a => [
          this.texto(a['id']),
          this.texto(a['nombre'] ?? a['titulo']),
          this.texto(a['fecha']),
          this.texto(a['estado']),
          this.texto(a['dependencia']?.['nombre'])
        ]);

        this.generarTabla(
          'Informe de actividades',
          [
            'ID',
            'Actividad',
            'Fecha',
            'Estado',
            'Dependencia'
          ],
          filas,
          'EPQ_Actividades.pdf'
        );

      }
    );
  }

  // =====================================
  // INFORME DE AUSENCIAS
  // =====================================

  downloadAbsencesReport(): void {

    this.ejecutar(
      'ausencias',
      this.reportsService.getAbsences(),
      respuesta => {

        const ausencias = this.obtenerLista(respuesta);

        const filas = ausencias.map(a => [
          this.texto(a['id']),
          this.texto(
            a['empleado']?.['nombre'] ??
            a['empleado']?.['nombres']
          ),
          this.texto(a['tipo']),
          this.texto(a['fechaInicio']),
          this.texto(a['fechaFin']),
          this.texto(a['estado'])
        ]);

        this.generarTabla(
          'Informe de ausencias',
          [
            'ID',
            'Empleado',
            'Tipo',
            'Inicio',
            'Fin',
            'Estado'
          ],
          filas,
          'EPQ_Ausencias.pdf'
        );

      }
    );
  }

  // =====================================
  // INFORME MENSUAL
  // =====================================

  downloadMonthlyReport(): void {

    this.ejecutar(
      'mensual',

      forkJoin({
        empleados: this.reportsService.getEmployees(),
        dependencias: this.reportsService.getDependencies(),
        actividades: this.reportsService.getActivities(),
        ausencias: this.reportsService.getAbsences()
      }),

      respuesta => {

        const datos = respuesta as Registro;

        const empleados = this.obtenerLista(datos['empleados']);
        const dependencias = this.obtenerLista(datos['dependencias']);
        const actividades = this.obtenerLista(datos['actividades']);
        const ausencias = this.obtenerLista(datos['ausencias']);

        const hoy = new Date();

        const mes = hoy.getMonth();
        const anio = hoy.getFullYear();

        const perteneceAlMes = (valor: unknown): boolean => {

          if (typeof valor !== 'string') {
            return false;
          }

          // Se esperan fechas con formato YYYY-MM-DD.
          const coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);

          if (!coincidencia) {
            return false;
          }

          return (
            Number(coincidencia[1]) === anio &&
            Number(coincidencia[2]) === mes + 1
          );

        };

        const actividadesMes = actividades.filter(a =>
          perteneceAlMes(a['fecha'])
        );

        const ausenciasMes = ausencias.filter(a =>
          perteneceAlMes(a['fechaInicio'])
        );

        const filas = [
          [
            'Empleados registrados (total actual)',
            String(empleados.length)
          ],
          [
            'Dependencias registradas (total actual)',
            String(dependencias.length)
          ],
          [
            'Actividades del mes',
            String(actividadesMes.length)
          ],
          [
            'Ausencias iniciadas en el mes',
            String(ausenciasMes.length)
          ]
        ];

        const periodo = `${anio}-${String(mes + 1).padStart(2, '0')}`;

        this.generarTabla(
          `Informe mensual de gestión - ${periodo}`,
          [
            'Indicador',
            'Cantidad'
          ],
          filas,
          `EPQ_Informe_Mensual_${periodo}.pdf`
        );

      }
    );
  }

}
