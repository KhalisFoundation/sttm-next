import React, { useState, useEffect } from 'react'

import { buildApiUrl } from '@sttm/banidb';
import { apiClient } from '@/util/api-client';
import { isKeyExists } from '@/util';

import { useFavourite } from '@/hooks';
import SearchResult from '@/components/Search/SearchResults/SearchResult';
import SearchResultsSkeleton from '@/components/Search/SearchResults/SearchResultsSkeleton';
import { useGetUser } from '@/hooks';

import { IUser } from '@/types/user'
import convertApiDataToFavoriteShabad from '../utils/convert-api-data-to-favorite-shabad';
import getFormattedShabads from '@/pages/FavouriteShabads/utils/getFormattedFavShabads';
import FavouriteBaniCard, { FavouriteBani } from './FavouriteBaniCard';
import GenericError, { BalpreetSingh } from '@/components/GenericError';
import { TEXTS } from '@/constants/texts';

const FavouriteShabads = () => {
  const { isLoading: isUserLoading } = useGetUser<IUser>()
  const { favourites, removeFavouriteBani } = useFavourite();
  // A favourite is either a shabad (shabadId) or a whole bani (baniId). The
  // list comes back from the DB newest-first; we render it in that same order,
  // each entry as its own card type (bani or shabad).
  const shabadFavourites = favourites.filter((f) => f.shabadId != null);
  const baniFavourites = favourites.filter((f) => f.baniId != null);
  const [shabadsLoading, setShabadsLoading] = useState(true)
  const [banisLoading, setBanisLoading] = useState(true)
  const [shabadsListing, setShabadsListing] = useState<ReturnType<typeof convertApiDataToFavoriteShabad>[]>([])
  const [banisListing, setBanisListing] = useState<FavouriteBani[]>([])
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (shabadFavourites.length) {
      const id = shabadFavourites.map((f) => f.shabadId).join(',')
      const url = encodeURI(buildApiUrl({ API_URL: process.env.API_URL, id: id as unknown as number }));

      apiClient(url)
        .then(data => {
          // apiClient resolves to undefined when the request failed.
          if (!data || typeof data !== 'object') {
            setLoadError(true)
            return
          }
          let shabadsArray: ReturnType<typeof convertApiDataToFavoriteShabad>[] = []
          if (isKeyExists(data, 'shabadIds')) {
            // Multiple ids: shabads come back in a `shabads` array.
            shabadsArray = getFormattedShabads(data.shabads, shabadFavourites)
              .map(convertApiDataToFavoriteShabad)
          } else {
            // Single id: the shabad is at the top level (no `shabads` array).
            const [formatted] = getFormattedShabads([data], shabadFavourites)
            shabadsArray.push(convertApiDataToFavoriteShabad(formatted))
          }
          setShabadsListing(shabadsArray)
        })
        .catch(() => setLoadError(true))
        .finally(() => {
          setShabadsLoading(false);
        })
    } else {
      setShabadsListing([])
      setShabadsLoading(false);
    }
  }, [shabadFavourites.length])

  // Bani favourites: fetch each bani for its name (both encodings + english),
  // which the card renders exactly like a favourite shabad.
  useEffect(() => {
    if (!baniFavourites.length) {
      setBanisListing([])
      setBanisLoading(false)
      return
    }
    Promise.all(
      baniFavourites.map((f) =>
        fetch(`${process.env.BANIS_API_URL}/${f.baniId}`)
          .then((r) => r.json())
          .then((data) => ({
            baniId: f.baniId as number,
            gurmukhi: data?.baniInfo?.gurmukhi ?? '',
            unicode: data?.baniInfo?.unicode ?? '',
            english: data?.baniInfo?.english ?? '',
          })),
      ),
    )
      .then((results) => setBanisListing(results))
      .catch(() => setBanisListing([]))
      .finally(() => setBanisLoading(false))
  }, [baniFavourites.length])

  if (isUserLoading) {
    return <SearchResultsSkeleton label="Loading favourite Shabads" />
  }
  if (loadError) {
    return (
      <GenericError
        title={TEXTS.LOAD_ERROR}
        description={TEXTS.LOAD_ERROR_DESCRIPTION}
        image={BalpreetSingh}
      />
    )
  }

  // Look up prepared card data by id so we can render `favourites` in DB order.
  const baniById = new Map(banisListing.map((b) => [b.baniId, b]))
  const shabadById = new Map(shabadsListing.map((s) => [s.shabadId, s]))
  const isDataLoading = shabadsLoading || banisLoading
  const hasAny = shabadsListing.length > 0 || banisListing.length > 0

  return (
    <div className="favourite-shabads">
      <h2 className="favourite-shabads-heading">Favourite Shabads</h2>

      <div className='favourite-shabads-list'>
        {isDataLoading ? (
          <SearchResultsSkeleton label="Loading favourite Shabads" />
        ) : hasAny ? (
          <ul className="search-results-display">
            {favourites.map((fav) => {
              if (fav.baniId != null) {
                const bani = baniById.get(fav.baniId)
                return bani ? (
                  <FavouriteBaniCard
                    key={`bani-${fav.baniId}`}
                    bani={bani}
                    onRemove={(baniId) => removeFavouriteBani.mutate(baniId)}
                  />
                ) : null
              }
              const shabad = shabadById.get(fav.shabadId ?? undefined)
              // No search context on the favourites page — q/type/source omit
              // cleanly from the shabad link (NaN/'' are filtered out).
              return shabad ? (
                <SearchResult key={`shabad-${fav.shabadId}`} shabad={shabad} q="" type={NaN} source="" />
              ) : null
            })}
          </ul>
        ) : (
          <p className="favourite-shabads-no-select"> There is no favourite shabad selected. Add some shabads to your list of favourite shabads. </p>
        )}
      </div>
    </div>
  )
}

export default FavouriteShabads
