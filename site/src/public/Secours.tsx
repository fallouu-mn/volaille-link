import { Component, type ReactNode } from 'react';

/** Si une page tombe en panne, le reste du site (menu, WhatsApp, pied de page) reste là, et `sinon` prend sa place : jamais d'écran vide. Une nouvelle adresse redonne sa chance à la page. */
export class Secours extends Component<{ adresse: string; sinon: ReactNode; children: ReactNode }, { panne: string | null }> {
  override state = { panne: null };
  static getDerivedStateFromError() { return { panne: '' }; }
  override componentDidCatch() { this.setState({ panne: this.props.adresse }); }
  override componentDidUpdate() { if (this.state.panne && this.state.panne !== this.props.adresse) this.setState({ panne: null }); }
  override render() { return this.state.panne === null ? this.props.children : this.props.sinon; }
}
