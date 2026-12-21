import { Component, Inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Dependency } from '../../core/models/dependency.model';
import { DependencyParent } from '../../core/models/dependency-parent.model';
import { DependencyService } from '../../core/services/dependency.service';

interface MindNode {
  id: number;
  name: string;
  dependency: Dependency;
  hasChildren: boolean;
  expanded: boolean;
  children: MindNode[];
  loadingChildren: boolean;
  x: number;
  y: number;
}

@Component({
  selector: 'app-dependencies',
  standalone: false,
  templateUrl: './dependencies.component.html',
  styleUrls: ['./dependencies.component.scss']
})
export class DependenciesComponent {
  selectedParent = '';
  selectedParentId: number | null = null;
  /** The dependency record used as the map root (may be a root or any dependency). */
  selectedRootDependency: Dependency | null = null;
  parentDependencies: DependencyParent[] = [];
  loadingDependencies = true;
  dependencyLoadError = '';

  rootNodes: MindNode[] = [];
  activeLevels: MindNode[][] = [];

  private allDependencies: Dependency[] = [];
  private databaseDependencies: Dependency[] = [];
  private childrenByParent = new Map<number, Dependency[]>();
  private readonly nodeWidth = 220;
  private readonly horizontalGap = 40;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    @Inject(DependencyService) private readonly dependencyService: DependencyService
  ) {
    this.route.queryParamMap.subscribe(params => {
      const parent = params.get('parent');
      const focusId = params.get('focusId');
      if (focusId) {
        this.selectById(Number(focusId), parent || '');
      } else if (parent) {
        this.selectParent(parent);
      }
    });

    this.loadDependencies();
  }

  private loadDependencies(): void {
    this.loadingDependencies = true;
    this.dependencyLoadError = '';

    forkJoin({
      dependencies: this.dependencyService.getAll(),
      parents: this.dependencyService.getParents()
    }).subscribe({
      next: ({ dependencies, parents }) => {
        this.allDependencies = dependencies || [];
        this.databaseDependencies = this.allDependencies.filter(d => d.active !== false);
        this.parentDependencies = parents || [];
        this.childrenByParent = this.groupChildren(this.databaseDependencies);
        this.loadingDependencies = false;

        const focusId = this.route.snapshot.queryParamMap.get('focusId');
        const parent = this.route.snapshot.queryParamMap.get('parent');
        if (focusId) {
          this.selectById(Number(focusId), parent || this.selectedParent);
        } else if (this.selectedParent || parent) {
          this.selectParent(parent || this.selectedParent);
        }
      },
      error: error => {
        console.error('No se pudieron cargar las dependencias.', error);
        this.loadingDependencies = false;
        this.dependencyLoadError = 'No se pudieron cargar las dependencias. Inténtalo de nuevo.';
      }
    });
  }

  selectParent(parent: string | DependencyParent): void {
    this.selectedParent = typeof parent === 'string' ? parent : parent.name;
    this.selectedParentId = null;
    this.selectedRootDependency = null;
    this.rootNodes = [];
    this.activeLevels = [];
    this.dependencyLoadError = '';

    if (this.loadingDependencies || this.allDependencies.length === 0) return;

    const normalizedParent = this.normalizeName(this.selectedParent);

    // 1) Try to resolve as a root (from /roots).
    const parentRecord = this.parentDependencies.find((item: DependencyParent) =>
      this.normalizeName(item.name) === normalizedParent
    );

    // 2) Resolve the actual dependency record for this name.
    const anyDep = this.allDependencies.find((item: Dependency) =>
      item.parentId == null && this.normalizeName(item.name) === normalizedParent
    ) || this.allDependencies.find((item: Dependency) =>
      this.normalizeName(item.name) === normalizedParent
    ) || null;

    if (!parentRecord && !anyDep) {
      this.dependencyLoadError = `No se encontró "${this.selectedParent}" en la tabla de dependencias.`;
      return;
    }

    // Igual que al inicio: el id de /roots manda para los hijos directos de la raíz.
    const rootId = parentRecord?.id ?? anyDep?.id ?? null;
    this.selectedParentId = rootId;
    this.selectedRootDependency = anyDep || (parentRecord ? { id: parentRecord.id, name: parentRecord.name, active: parentRecord.active } : null);

    const children = (rootId != null ? (this.childrenByParent.get(rootId) || []) : [])
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));

    const nodes: Dependency[] = [];
    for (const child of children) {
      if (!nodes.some(n => n.id === child.id)) nodes.push(child);
    }

    this.rootNodes = nodes.map(dep => this.toNode(dep));
    this.layoutLevel(this.rootNodes);
    this.rebuildLevels();
  }

  private selectById(id: number, fallbackName: string): void {
    if (this.loadingDependencies || this.allDependencies.length === 0) {
      // will be retried after load
      if (fallbackName) this.selectedParent = fallbackName;
      return;
    }
    const dep = this.allDependencies.find(d => d.id === id);
    if (dep) {
      this.selectParent(dep.name);
      return;
    }
    if (fallbackName) {
      this.selectParent(fallbackName);
      return;
    }
    this.dependencyLoadError = 'No se encontró la dependencia solicitada.';
  }

  onNodeClick(node: MindNode): void {
    // Toggle expansion: clicking an expanded node collapses its branch.
    if (node.expanded) {
      node.expanded = false;
      node.children = [];
      this.rebuildLevels();
      return;
    }

    const children = this.getChildren(node.dependency);

    if (children.length === 0) {
      // Leaf node: navigate to the employee list for this subdependency.
      this.openDependency(node);
      return;
    }

    // Collapse siblings at the same level so the map stays readable.
    this.collapseSiblingsOf(node);

    node.children = children.map(dep => this.toNode(dep));
    node.expanded = true;
    this.layoutLevel(node.children);
    this.rebuildLevels();
  }

  openDependency(node: MindNode): void {
    this.router.navigate(['/dependency-detail', node.id], {
      queryParams: { from: this.selectedParent || this.selectedRootDependency?.name || '', fromId: this.selectedRootDependency?.id ?? '' }
    });
  }

  viewEmployees(node: MindNode, event: MouseEvent): void {
    event.stopPropagation();
    this.openDependency(node);
  }

  openRootEmployees(): void {
    const dep = this.selectedRootDependency;
    if (!dep) return;
    this.router.navigate(['/dependency-detail', dep.id], {
      queryParams: { from: this.selectedParent || dep.name, fromId: dep.id }
    });
  }

  isRoot(node: MindNode): boolean {
    return this.rootNodes.some(n => n.id === node.id);
  }

  trackByNodeId(_: number, node: MindNode): number {
    return node.id;
  }

  private toNode(dep: Dependency): MindNode {
    const isTalentoHumano =
      this.normalizeName(dep.name) === this.normalizeName('OFICINA TALENTO HUMANO');
    const isDisciplinario =
      this.normalizeName(dep.name) === this.normalizeName('CONTROL INTERNO DISCIPLINARIO');
    return {
      id: dep.id,
      name: dep.name,
      dependency: dep,
      hasChildren: !isTalentoHumano && !isDisciplinario && this.getChildren(dep).length > 0,
      expanded: false,
      children: [],
      loadingChildren: false,
      x: 0,
      y: 0
    };
  }

  /**
   * Hijos de un nodo, con la lógica original (childrenByParent.get(dep.id)), más:
   * - No repite nodos que ya están visibles en el mapa (corta el bucle de GERENCIA).
   * - Oculta LABORATORIO debajo de CONTROL INTERNO DISCIPLINARIO (no va ahí).
   */
  private getChildren(dep: Dependency): Dependency[] {
    const blocked = new Set<number>([dep.id]);
    if (this.selectedRootDependency) blocked.add(this.selectedRootDependency.id);
    this.rootNodes.forEach(n => blocked.add(n.id));
    this.activeLevels.forEach(level => level.forEach(n => blocked.add(n.id)));

    const isDisciplinario =
      this.normalizeName(dep.name) === this.normalizeName('CONTROL INTERNO DISCIPLINARIO');

    const isTalentoHumano =
      this.normalizeName(dep.name) === this.normalizeName('OFICINA TALENTO HUMANO');

    return (this.childrenByParent.get(dep.id) || [])
      .filter(child => !blocked.has(child.id))
      .filter(child => !isDisciplinario)
      .filter(child => !isTalentoHumano)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  private layoutLevel(nodes: MindNode[]): void {
    const totalWidth = nodes.length * this.nodeWidth + Math.max(0, nodes.length - 1) * this.horizontalGap;
    const startX = Math.max(20, (900 - totalWidth) / 2);
    nodes.forEach((node, index) => {
      node.x = startX + index * (this.nodeWidth + this.horizontalGap);
      node.y = 0;
    });
  }

  private rebuildLevels(): void {
    const levels: MindNode[][] = [];
    let current = this.rootNodes;
    // Walk down the single expanded path per level (siblings collapsed on expand).
    while (current && current.length > 0) {
      const expanded = current.find(n => n.expanded && n.children.length > 0);
      if (!expanded) break;
      this.layoutLevel(expanded.children);
      levels.push(expanded.children);
      current = expanded.children;
    }
    this.activeLevels = levels;
  }

  private collapseSiblingsOf(node: MindNode): void {
    const level = this.findLevelContaining(node);
    if (!level) return;
    for (const n of level) {
      if (n.id !== node.id) {
        n.expanded = false;
        n.children = [];
      }
    }
  }

  private findLevelContaining(node: MindNode): MindNode[] | null {
    if (this.rootNodes.some(n => n.id === node.id)) return this.rootNodes;
    for (const level of this.activeLevels) {
      if (level.some(n => n.id === node.id)) return level;
    }
    return null;
  }

  private groupChildren(dependencies: Dependency[]): Map<number, Dependency[]> {
    const map = new Map<number, Dependency[]>();
    for (const dep of dependencies) {
      if (dep.parentId == null) continue;
      const list = map.get(dep.parentId) || [];
      list.push(dep);
      map.set(dep.parentId, list);
    }
    return map;
  }

  private normalizeName(name: string): string {
    return (name || '')
      .trim()
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\b(de|del|la|las|el|los)\b/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
}
