import type { GurbaniVerse } from '@/types/shabad';
import React from 'react';
import ShabadContent from '../../components/ShabadContent';
import { buildApiUrl } from '@sttm/banidb';
import { SYNC_TYPES, TEXTS } from '../../constants';
import { versesToGurbani } from '../../util';
import ShabadSkeleton from '../Shabad/ShabadSkeleton';

/**
 *
 *
 * @export
 * @class Viewer
 * @augments {React.PureComponent<ViewerProps, { response: object}>}
 */
interface ViewerVerse {
  mangalPosition?: string | null;
  [key: string]: unknown;
}
interface ViewerData {
  id?: number;
  type?: string;
  highlight?: number | string;
  baniLength?: string | false;
  [key: string]: unknown;
}
interface ViewerProps {
  data: ViewerData;
  showFullScreen?: boolean;
}
interface ViewerResponse {
  verses?: ViewerVerse[];
  baniInfo?: unknown;
  shabadInfo?: unknown;
  ceremonyInfo?: unknown;
  // The fetch for what the sangat pushed failed; shown instead of a spinner.
  error?: boolean;
}
interface ViewerState {
  response: ViewerResponse | null;
  type: string | null | undefined;
}

export default class Viewer extends React.PureComponent<ViewerProps, ViewerState> {
  state: ViewerState = {
    response: null,
    type: null,
  };

  _fetchShabad = (id: number | undefined) =>
    Promise.resolve(this.setState({ response: null }))
      .then(() => fetch(buildApiUrl({ id, API_URL: process.env.API_URL })))
      .then(r => r.json())
      .then(res => this.setState({ response: res }))
      .catch(() => this.setState({ response: { error: true } }));


  _fetchBani = (id: number | undefined) =>
    Promise.resolve(this.setState({ response: null }))
      .then(() => fetch(`${process.env.BANIS_API_URL}/${id}`))
      .then(r => r.json())
      .then(res => this.setState({ response: res }))
      .catch(() => this.setState({ response: { error: true } }));

  _fetchCeremony = (id: number | undefined) =>
    Promise.resolve(this.setState({ response: null }))
      .then(() => fetch(`${process.env.CEREMONIES_URL}${id}`))
      .then(r => r.json())
      .then(res => this.setState({ response: res }))
      .catch(() => this.setState({ response: { error: true } }));

  fetch = (data: ViewerData) => {
    const { type } = data;
    this.setState({ type });
    if (type === 'bani') {
      return this._fetchBani(data.id);
    } else if (type === 'shabad') {
      return this._fetchShabad(data.id);
    } else if (type === 'ceremony') {
      return this._fetchCeremony(data.id);
      // this.setState({ response: "Ceremonies coming soon." });
    }
  }

  componentDidMount() {
    if (Object.keys(this.props.data).length !== 0) {
      this.setState({ response: null });
      this.fetch(this.props.data);
    }
  }

  componentDidUpdate(prevProps: ViewerProps) {
    if (prevProps.data.id !== this.props.data.id ||
      prevProps.data.type !== this.props.data.type) {
      this.setState({ response: null });
      this.fetch(this.props.data);
    }
  }

  render() {
    const {
      props: { data, showFullScreen },
      state: { response, type },
    } = this;

    // Sangat hasn't pushed a shabad yet — show a placeholder so the
    // viewer doesn't render an empty page after connecting.
    if (Object.keys(data).length === 0) {
      return (
        <p className="sync-viewer__empty">
          {TEXTS.SYNC_WAITING_FOR_SHABAD}
        </p>
      );
    }

    if (response?.error) {
      return (
        <p className="sync-viewer__empty">
          {TEXTS.LOAD_ERROR}
        </p>
      );
    }

    if (response) {
      if (type === SYNC_TYPES.BANI) {
        return (
          <ShabadContent
            type="sync"
            highlight={parseInt(String(data.highlight))}
            gurbani={
              versesToGurbani(
                (response.verses ?? []).filter((v) => v.mangalPosition !== "above"),
                data.baniLength) as GurbaniVerse[]
            }
            info={response.baniInfo as GurbaniVerse}
            showFullScreen={showFullScreen}
          />
        )
      } else if (type === SYNC_TYPES.SHABAD) {
        return (
          <ShabadContent
            type="sync"
            highlight={parseInt(String(data.highlight))}
            gurbani={(response.verses ?? []) as GurbaniVerse[]}
            info={response.shabadInfo as GurbaniVerse}
            showFullScreen={showFullScreen}
          />
        )
      } else if (type === SYNC_TYPES.CEREMONY) {
        return (
          <ShabadContent
            type="sync"
            highlight={parseInt(String(data.highlight))}
            gurbani={versesToGurbani(response.verses ?? [], false, 'ceremony') as GurbaniVerse[]}
            info={response.ceremonyInfo as GurbaniVerse}
            showFullScreen={showFullScreen}
          />
        )
      }
    }

    return (
      <ShabadSkeleton
        label="Loading synced content"
        shabadCount={1}
      />
    );
  }
}
