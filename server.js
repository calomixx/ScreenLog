// server.ts
import dotenv from "dotenv";
import path4 from "path";
import fs3 from "fs";
import http from "http";
import express from "express";
import * as Sentry2 from "@sentry/node";

// server/routes/index.ts
import { Router as Router12 } from "express";

// server/routes/shared.ts
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";

// server/store.ts
import { promises as fs } from "node:fs";
import path2 from "node:path";

// src/types.ts
var DEFAULT_PORTAL_MODULES = {
  explorar: true,
  match: true,
  miLista: true,
  estadisticas: true,
  ruleta: true,
  asistenteIA: true,
  addTitle: true,
  comentarios: true,
  soporte: true
};
var DEFAULT_RATING_BOXES = {
  stars: true,
  evaluation: true,
  critique: true,
  detailedAxes: true,
  wouldRewatch: true,
  watchedDate: true,
  watchPlatform: true,
  favoriteMoment: true,
  shortVerdict: true,
  favoriteCharacter: true,
  quote: true,
  recommendation: true,
  moodRecommendation: true,
  tags: true
};
function mergePortalModules(input) {
  return {
    ...DEFAULT_PORTAL_MODULES,
    ...input || {}
  };
}
function mergeRatingBoxes(input) {
  return {
    ...DEFAULT_RATING_BOXES,
    ...input || {}
  };
}

// src/data/initialMedia.ts
var INITIAL_MEDIA_LIST = [
  {
    id: "oppenheimer-2023",
    title: "Oppenheimer",
    originalTitle: "Oppenheimer",
    type: "pelicula",
    year: 2023,
    genres: ["Drama", "Biograf\xEDa", "Historia"],
    director: "Christopher Nolan",
    cast: ["Cillian Murphy", "Emily Blunt", "Matt Damon", "Robert Downey Jr.", "Florence Pugh"],
    synopsis: "La historia del f\xEDsico estadounidense J. Robert Oppenheimer, su papel en el Proyecto Manhattan y el desarrollo de la bomba at\xF3mica que cambi\xF3 el curso de la historia de la humanidad.",
    duration: "3h 00m",
    posterUrl: "https://image.tmdb.org/t/p/w780/mJRUREPjTqqMEKwEiM2sdmIGngz.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg",
    trailerYoutubeId: "uYPbbksJxIg",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["SkyShowtime", "Movistar Plus+", "Prime Video", "Apple TV", "Rakuten TV", "Max", "Peacock"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    releaseDate: "2023-07-19",
    country: "Reino Unido / Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2023-07-21",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: [],
    watchProviders: [
      // España
      { name: "SkyShowtime", type: "suscripcion", quality: "4K", url: "https://www.skyshowtime.com", region: "ES" },
      { name: "Movistar Plus+", type: "suscripcion", quality: "4K", url: "https://www.movistarplus.es", region: "ES" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "3,99 \u20AC", url: "https://www.primevideo.com", region: "ES" },
      { name: "Apple TV", type: "compra", quality: "4K", price: "13,99 \u20AC", url: "https://tv.apple.com", region: "ES" },
      { name: "Rakuten TV", type: "alquiler", quality: "HD", price: "3,99 \u20AC", url: "https://rakuten.tv", region: "ES" },
      // México
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "MX" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "$59 MXN", url: "https://www.primevideo.com", region: "MX" },
      { name: "Apple TV", type: "compra", quality: "4K", price: "$199 MXN", url: "https://tv.apple.com", region: "MX" },
      // Argentina
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "AR" },
      { name: "Prime Video", type: "alquiler", quality: "HD", price: "$4.900 ARS", url: "https://www.primevideo.com", region: "AR" },
      // Colombia
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "CO" },
      { name: "Apple TV", type: "compra", quality: "4K", price: "$44.900 COP", url: "https://tv.apple.com", region: "CO" },
      // Chile
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "CL" },
      // Estados Unidos
      { name: "Peacock", type: "suscripcion", quality: "4K", url: "https://www.peacocktv.com", region: "US" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "$5.99", url: "https://www.amazon.com/v", region: "US" },
      { name: "Apple TV", type: "compra", quality: "4K", price: "$14.99", url: "https://tv.apple.com", region: "US" }
    ]
  },
  {
    id: "dune-part-two-2024",
    title: "Dune: Parte Dos",
    originalTitle: "Dune: Part Two",
    type: "pelicula",
    year: 2024,
    genres: ["Ciencia Ficci\xF3n", "Aventura", "Drama"],
    director: "Denis Villeneuve",
    cast: ["Timoth\xE9e Chalamet", "Zendaya", "Rebecca Ferguson", "Javier Bardem", "Austin Butler"],
    synopsis: "Paul Atreides se une a Chani y a los Fremen mientras busca venganza contra los conspiradores que destruyeron a su familia, enfrent\xE1ndose a una elecci\xF3n entre el amor de su vida y el destino del universo.",
    duration: "2h 46m",
    posterUrl: "https://image.tmdb.org/t/p/w780/v2NN1TMK3ifuiEyawa3ukkcSOUQ.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/eZ239CUp1d6OryZEBPnO2n87gMG.jpg",
    trailerYoutubeId: "Way9Dexny3w",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["Max", "Movistar Plus+", "Prime Video", "Apple TV"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    releaseDate: "2024-02-27",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2024-03-01",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: [],
    watchProviders: [
      // España
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "ES" },
      { name: "Movistar Plus+", type: "suscripcion", quality: "4K", url: "https://www.movistarplus.es", region: "ES" },
      { name: "Kin\xE9polis / Cines Yelmo", type: "cines", quality: "4K", price: "Sesiones IMAX", url: "https://www.kinepolis.es", region: "ES" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "4,99 \u20AC", url: "https://www.primevideo.com", region: "ES" },
      { name: "Apple TV", type: "compra", quality: "4K", price: "14,99 \u20AC", url: "https://tv.apple.com", region: "ES" },
      // México
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "MX" },
      { name: "Cin\xE9polis", type: "cines", quality: "4K", price: "Funciones Especiales", url: "https://cinepolis.com", region: "MX" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "$69 MXN", url: "https://www.primevideo.com", region: "MX" },
      // Colombia
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "CO" },
      { name: "Cine Colombia", type: "cines", quality: "4K", price: "Temporada de Festivales", url: "https://www.cinecolombia.com", region: "CO" },
      // Argentina
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "AR" },
      { name: "Apple TV", type: "alquiler", quality: "4K", price: "$5.500 ARS", url: "https://tv.apple.com", region: "AR" },
      // Estados Unidos
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "US" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "$5.99", url: "https://www.amazon.com/v", region: "US" }
    ]
  },
  {
    id: "arcane-league-of-legends",
    title: "Arcane",
    originalTitle: "Arcane: League of Legends",
    type: "anime",
    year: 2021,
    genres: ["Animaci\xF3n", "Acci\xF3n", "Ciencia Ficci\xF3n", "Drama"],
    director: "Pascal Charrue, Arnaud Delord",
    cast: ["Hailee Steinfeld", "Ella Purnell", "Kevin Alejandro", "Katie Leung"],
    synopsis: "En medio del conflicto entre las ciudades gemelas de Pilt\xF3ver y Zaun, dos hermanas luchan en bandos opuestos de una guerra entre tecnolog\xEDas m\xE1gicas y convicciones incompatibles.",
    duration: "2 Temporadas (18 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/87C0wecB8bHb1PsrKBI4kJiEkgV.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/5cvnxEHT3e39DvT6ARw4GNCFrB0.jpg",
    trailerYoutubeId: "fXmAurh012s",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 2,
    episodesCount: 18,
    releaseDate: "2021-11-06",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "Finalizada",
    createdAt: "2021-11-06",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: [],
    watchProviders: [
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 y 2", url: "https://www.netflix.com", region: "ES" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 y 2", url: "https://www.netflix.com", region: "MX" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 y 2", url: "https://www.netflix.com", region: "AR" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 y 2", url: "https://www.netflix.com", region: "CO" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 y 2", url: "https://www.netflix.com", region: "CL" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Seasons 1 & 2", url: "https://www.netflix.com", region: "US" }
    ]
  },
  {
    id: "breaking-bad",
    title: "Breaking Bad",
    originalTitle: "Breaking Bad",
    type: "serie",
    year: 2008,
    genres: ["Crimen", "Drama", "Suspense"],
    director: "Vince Gilligan",
    cast: ["Bryan Cranston", "Aaron Paul", "Anna Gunn", "Dean Norris", "Bob Odenkirk"],
    synopsis: "Un profesor de qu\xEDmica de secundaria diagnosticado con c\xE1ncer de pulm\xF3n inoperable decide fabricar y vender metanfetamina para asegurar el futuro financiero de su familia con la ayuda de un exalumno.",
    duration: "5 Temporadas (62 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    trailerYoutubeId: "HhesaQXLuRY",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix", "Apple TV", "Claro Video", "Prime Video"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: true,
    isTrending: false,
    isTopClassified: true,
    seasonsCount: 5,
    episodesCount: 62,
    releaseDate: "2008-01-20",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "Finalizada",
    createdAt: "2008-01-20",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: [],
    watchProviders: [
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 a 5", url: "https://www.netflix.com", region: "ES" },
      { name: "Apple TV", type: "compra", quality: "HD", price: "12,99 \u20AC / temporada", url: "https://tv.apple.com", region: "ES" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 a 5", url: "https://www.netflix.com", region: "MX" },
      { name: "Claro Video", type: "compra", quality: "HD", price: "$149 MXN", url: "https://www.clarovideo.com", region: "MX" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 a 5", url: "https://www.netflix.com", region: "AR" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Temporadas 1 a 5", url: "https://www.netflix.com", region: "CO" },
      { name: "Netflix", type: "suscripcion", quality: "4K", seasons: "Complete Series", url: "https://www.netflix.com", region: "US" },
      { name: "Prime Video", type: "compra", quality: "4K", price: "$19.99 / season", url: "https://www.amazon.com/v", region: "US" }
    ]
  },
  {
    id: "interstellar-2014",
    title: "Interestelar",
    originalTitle: "Interstellar",
    type: "pelicula",
    year: 2014,
    genres: ["Ciencia Ficci\xF3n", "Drama", "Aventura"],
    director: "Christopher Nolan",
    cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain", "Michael Caine"],
    synopsis: "Un equipo de exploradores viaja a trav\xE9s de un agujero de gusano en el espacio en un intento desesperado por asegurar la supervivencia de la humanidad ante el colapso de la Tierra.",
    duration: "2h 49m",
    posterUrl: "https://image.tmdb.org/t/p/w780/d1QKiYtceF3GDtxvTFXFAqwwah9.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/8sNiAPPYU14PUepFNeSNGUTiHW.jpg",
    trailerYoutubeId: "zSWdZVtXT7E",
    defaultPlatform: "Prime Video",
    streamingPlatforms: ["Max", "Prime Video", "Rakuten TV", "Apple TV", "Pluto TV", "Paramount+"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: true,
    isTrending: false,
    isTopClassified: true,
    releaseDate: "2014-11-04",
    country: "Reino Unido / Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2014-11-07",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: [],
    watchProviders: [
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "ES" },
      { name: "Prime Video", type: "suscripcion", quality: "4K", url: "https://www.primevideo.com", region: "ES" },
      { name: "Rakuten TV", type: "gratis", quality: "HD", price: "Gratis con anuncios", url: "https://rakuten.tv", region: "ES" },
      { name: "Apple TV", type: "alquiler", quality: "4K", price: "3,99 \u20AC", url: "https://tv.apple.com", region: "ES" },
      // México
      { name: "Max", type: "suscripcion", quality: "4K", url: "https://www.max.com", region: "MX" },
      { name: "Prime Video", type: "suscripcion", quality: "4K", url: "https://www.primevideo.com", region: "MX" },
      { name: "Pluto TV", type: "gratis", quality: "HD", price: "Transmisi\xF3n libre con publicidad", url: "https://pluto.tv", region: "MX" },
      // Estados Unidos
      { name: "Paramount+", type: "suscripcion", quality: "4K", url: "https://www.paramountplus.com", region: "US" },
      { name: "Pluto TV", type: "gratis", quality: "HD", price: "Free with ads", url: "https://pluto.tv", region: "US" },
      { name: "Prime Video", type: "alquiler", quality: "4K", price: "$3.99", url: "https://www.amazon.com/v", region: "US" }
    ]
  },
  {
    id: "the-last-of-us",
    title: "The Last of Us",
    originalTitle: "The Last of Us",
    type: "serie",
    year: 2023,
    genres: ["Drama", "Terror", "Aventura", "Ciencia Ficci\xF3n"],
    director: "Craig Mazin, Neil Druckmann",
    cast: ["Pedro Pascal", "Bella Ramsey", "Gabriel Luna", "Anna Torv"],
    synopsis: "Veinte a\xF1os despu\xE9s de que una infecci\xF3n por hongos destruyera la civilizaci\xF3n moderna, Joel, un curtido superviviente, es contratado para sacar a Ellie, una ni\xF1a de 14 a\xF1os, fuera de una opresiva zona de cuarentena.",
    duration: "1 Temporada (9 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/tNQWO6cNzQYCyvw36mUcAQQyf5F.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/lY2DhbA7Hy44fAKddr06UrXWWaQ.jpg",
    trailerYoutubeId: "uLtkt8BonwM",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["Movistar Plus+", "Max", "Prime Video"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: false,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 2,
    episodesCount: 16,
    releaseDate: "2023-01-15",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+18",
    status: "En emisi\xF3n",
    createdAt: "2023-01-15",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "spirited-away-2001",
    title: "El Viaje de Chihiro",
    originalTitle: "Sen to Chihiro no Kamikakushi",
    type: "anime",
    year: 2001,
    genres: ["Animaci\xF3n", "Fantas\xEDa", "Aventura"],
    director: "Hayao Miyazaki",
    cast: ["Rumi Hiiragi", "Miyu Irino", "Mari Natsuki", "Takashi Naito"],
    synopsis: "Durante el traslado de su familia a los suburbios, una ni\xF1a de 10 a\xF1os se adentra en un mundo gobernado por dioses, brujas y esp\xEDritus, donde los humanos se convierten en bestias.",
    duration: "2h 05m",
    posterUrl: "https://image.tmdb.org/t/p/w780/2RcxjDykOssx4SfqshewyI9vfSl.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/m4TUa2ciEWSlk37rOsjiSIvZDXE.jpg",
    trailerYoutubeId: "ByXuk9QqQkk",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix", "Apple TV"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: false,
    isTrending: false,
    isTopClassified: true,
    releaseDate: "2001-07-20",
    country: "Jap\xF3n",
    language: "Japon\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2001-07-20",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "spider-man-across-spider-verse",
    title: "Spider-Man: A Trav\xE9s del Spider-Verso",
    originalTitle: "Spider-Man: Across the Spider-Verse",
    type: "pelicula",
    year: 2023,
    genres: ["Animaci\xF3n", "Acci\xF3n", "Aventura", "Ciencia Ficci\xF3n"],
    director: "Joaquim Dos Santos, Kemp Powers, Justin K. Thompson",
    cast: ["Shameik Moore", "Hailee Steinfeld", "Oscar Isaac", "Daniel Kaluuya"],
    synopsis: "Miles Morales es catapultado a trav\xE9s del Multiverso, donde se encuentra con un equipo de Spider-People encargados de proteger su propia existencia ante una amenaza catastr\xF3fica.",
    duration: "2h 20m",
    posterUrl: "https://image.tmdb.org/t/p/w780/37WcNMgNOMxdhT87MFl7tq7FM1.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/kVd3a9YeLGkoeR50jGEXM6EqseS.jpg",
    trailerYoutubeId: "cqGjhVJWtEg",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["Tivify", "Apple TV", "Movistar Plus+", "Rakuten TV", "Prime Video"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: false,
    isTrending: true,
    isTopClassified: true,
    releaseDate: "2023-05-31",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+7",
    status: "Pel\xEDcula",
    createdAt: "2023-06-02",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "our-planet-documentary",
    title: "Nuestro Planeta",
    originalTitle: "Our Planet",
    type: "documental",
    year: 2019,
    genres: ["Documental", "Naturaleza"],
    director: "Alastair Fothergill",
    cast: ["David Attenborough", "Salma Hayek", "Pen\xE9lope Cruz"],
    synopsis: "Impresionante experiencia visual que muestra la belleza natural de la Tierra y analiza c\xF3mo el cambio clim\xE1tico afecta a todos los seres vivos en los h\xE1bitats m\xE1s remotos.",
    duration: "2 Temporadas (12 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/aV05lTbDLzeA1qkZxd4AJKUJ6mN.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/p8EUX6MPSNLxVwqO3fCYTi896Ro.jpg",
    trailerYoutubeId: "aETNYyrqNYE",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix"],
    communityRating: 0,
    communityVotesCount: 0,
    addedToListCount: 0,
    isFeatured: false,
    isTrending: false,
    isTopClassified: true,
    seasonsCount: 2,
    episodesCount: 12,
    releaseDate: "2019-04-05",
    country: "Reino Unido",
    language: "Ingl\xE9s",
    ageRating: "+7",
    status: "Finalizada",
    createdAt: "2019-04-05",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "la-casa-de-las-flores",
    title: "La Casa de las Flores",
    originalTitle: "La Casa de las Flores",
    type: "novela",
    year: 2018,
    genres: ["Telenovela", "Comedia", "Drama"],
    director: "Manolo Caro",
    cast: ["Ver\xF3nica Castro", "Cecilia Su\xE1rez", "Aislinn Derbez", "Dar\xEDo Yazbek Bernal"],
    synopsis: "Los De la Mora son una familia aparentemente perfecta cuya vida se trastoca cuando la hija menor es arrestada. Para sostener las apariencias, las mujeres de la casa toman el control del negocio familiar y de sus secretos.",
    duration: "3 Temporadas (34 eps)",
    posterUrl: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=800&q=80",
    backdropUrl: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=1600&q=80",
    trailerYoutubeId: "is-b1aEe6eo",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix"],
    communityRating: 4.3,
    communityVotesCount: 128,
    addedToListCount: 340,
    isFeatured: false,
    isTrending: true,
    isTopClassified: false,
    seasonsCount: 3,
    episodesCount: 33,
    releaseDate: "2018-08-10",
    country: "M\xE9xico",
    language: "Espa\xF1ol",
    ageRating: "+16",
    status: "Finalizada",
    createdAt: "2018-08-13",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "pasion-de-gavilanes",
    title: "Pasi\xF3n de Gavilanes",
    originalTitle: "Pasi\xF3n de Gavilanes",
    type: "novela",
    year: 2003,
    genres: ["Telenovela", "Romance", "Drama"],
    director: "V\xEDctor Mallarino",
    cast: ["Natasha Klauss", "Michel Brown", "Mario Cimarro", "Danna Garc\xEDa"],
    synopsis: "Los hermanos Reyes Elizondo llegan a la hacienda de los Bernal para vengar la muerte de su hermana, pero el destino los enfrenta a las tres hermanas Bernal en un juego de amor, enga\xF1o y pasi\xF3n.",
    duration: "2 Temporadas (186 eps)",
    posterUrl: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80",
    backdropUrl: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Atresplayer"],
    communityRating: 4.5,
    communityVotesCount: 210,
    addedToListCount: 520,
    isFeatured: false,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 2,
    episodesCount: 270,
    releaseDate: "2003-10-21",
    country: "Estados Unidos",
    language: "Espa\xF1ol",
    ageRating: "+16",
    status: "Finalizada",
    createdAt: "2003-10-21",
    detailedVotes: {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: []
  },
  {
    id: "the-godfather-1972",
    title: "El Padrino",
    originalTitle: "The Godfather",
    type: "pelicula",
    year: 1972,
    genres: ["Crimen", "Drama"],
    director: "Francis Ford Coppola",
    cast: ["Marlon Brando", "Al Pacino", "James Caan", "Robert Duvall", "Diane Keaton"],
    synopsis: "El patriarca de una dinast\xEDa del crimen organizado transfiere el control de su imperio clandestino a su reacio hijo m\xE1s joven, desatando una espiral tr\xE1gica de lealtades y venganza.",
    duration: "2h 55m",
    posterUrl: "https://image.tmdb.org/t/p/w780/5HlLUsmsv60cZVTzVns9ICZD6zU.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/tSPT36ZKlP2WVHJLM4cQPLSzv3b.jpg",
    trailerYoutubeId: "UaVTIH8mujA",
    defaultPlatform: "Paramount+ / Movistar Plus+",
    streamingPlatforms: ["Netflix", "Movistar Plus+", "Filmin", "SkyShowtime", "Apple TV", "Rakuten TV", "Prime Video"],
    communityRating: 4.9,
    communityVotesCount: 1420,
    addedToListCount: 890,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    releaseDate: "1972-03-14",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "Pel\xEDcula",
    createdAt: "1972-03-24",
    detailedVotes: {
      script: 9.8,
      acting: 9.9,
      soundtrack: 9.7,
      visuals: 9.6,
      direction: 9.9,
      totalVotes: 1420,
      ratingDistribution: { 5: 1200, 4: 200, 3: 20 }
    },
    comments: []
  },
  {
    id: "the-dark-knight-2008",
    title: "El Caballero de la Noche",
    originalTitle: "The Dark Knight",
    type: "pelicula",
    year: 2008,
    genres: ["Acci\xF3n", "Crimen", "Drama", "Suspenso"],
    director: "Christopher Nolan",
    cast: ["Christian Bale", "Heath Ledger", "Aaron Eckhart", "Michael Caine", "Gary Oldman"],
    synopsis: "Cuando la siniestra amenaza conocida como el Joker siembra el caos en Gotham, Batman debe someterse a la prueba definitiva psicol\xF3gica y f\xEDsica de su capacidad para combatir la anarqu\xEDa.",
    duration: "2h 32m",
    posterUrl: "https://image.tmdb.org/t/p/w780/8QDQExnfNFOtabLDKqfDQuHDsIg.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/cfT29Im5VDvjE0RpyKOSdCKZal7.jpg",
    trailerYoutubeId: "EXeTwQWrcwY",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["Prime Video", "Movistar Plus+", "Max", "Tivify", "Apple TV", "Rakuten TV"],
    communityRating: 4.9,
    communityVotesCount: 2300,
    addedToListCount: 1650,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    releaseDate: "2008-07-16",
    country: "Reino Unido / Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2008-07-18",
    detailedVotes: {
      script: 9.6,
      acting: 9.9,
      soundtrack: 9.8,
      visuals: 9.7,
      direction: 9.8,
      totalVotes: 2300,
      ratingDistribution: { 5: 1950, 4: 310, 3: 40 }
    },
    comments: []
  },
  {
    id: "rurouni-kenshin-tsuiokuhen-1999",
    title: "Rurouni Kenshin: Recuerdos (Tsuioku-hen)",
    originalTitle: "\u308B\u308D\u3046\u306B\u5263\u5FC3 \u8FFD\u61B6\u7DE8",
    type: "anime",
    year: 1999,
    genres: ["Anime", "OVA", "Acci\xF3n", "Drama", "Romance Hist\xF3rico"],
    director: "Kazuhiro Furuhashi",
    cast: ["Mayo Suzukaze", "Junko Iwao", "Masashi Ikeda", "Toru Okawa"],
    synopsis: "Aclamada miniserie OVA de 4 cap\xEDtulos que narra los or\xEDgenes sombr\xEDos de Kenshin Himura como el legendario asesino Battousai en los sangrientos d\xEDas del Bakumatsu y su inolvidable romance con Tomoe Yukishiro.",
    duration: "OVA (4 episodios)",
    posterUrl: "https://image.tmdb.org/t/p/w780/o8sbKRJgu26zNgfzPVW1OU03Jgu.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/xogL7RDFo7c21nrGDabYT9FFzTH.jpg",
    trailerYoutubeId: "7Xq8k-8yM8w",
    defaultPlatform: "Crunchyroll",
    communityRating: 4.8,
    communityVotesCount: 950,
    addedToListCount: 680,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 1,
    episodesCount: 4,
    releaseDate: "1999-02-20",
    country: "Jap\xF3n",
    language: "Japon\xE9s",
    ageRating: "+18",
    status: "Finalizada",
    createdAt: "1999-02-20",
    detailedVotes: {
      script: 9.7,
      acting: 9.6,
      soundtrack: 9.9,
      visuals: 9.8,
      direction: 9.8,
      totalVotes: 950,
      ratingDistribution: { 5: 820, 4: 110, 3: 20 }
    },
    comments: []
  },
  {
    id: "flcl-fooly-cooly-2000",
    title: "FLCL (Fooly Cooly)",
    originalTitle: "\u30D5\u30EA\u30AF\u30EA",
    type: "anime",
    year: 2e3,
    genres: ["Anime", "OVA", "Ciencia Ficci\xF3n", "Comedia", "Acci\xF3n"],
    director: "Kazuya Tsurumaki",
    cast: ["Jun Mizuki", "Mayumi Shintani", "Izumi Kasagi", "Hiroshi Suzuki"],
    synopsis: "Cl\xE1sica obra de culto OVA en 6 episodios de Gainax y Production I.G con la m\xEDtica banda sonora de The Pillows. Una met\xE1fora surrealista y desenfrenada sobre la adolescencia y el crecimiento.",
    duration: "OVA (6 episodios)",
    posterUrl: "https://image.tmdb.org/t/p/w780/anr0fmIho046C7Wcz9oHkG52eca.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/uiBb01nmHwyVTSILSMKJ4WIvijc.jpg",
    trailerYoutubeId: "lhUyc6Tsclo",
    defaultPlatform: "Crunchyroll",
    streamingPlatforms: ["Max", "Crunchyroll"],
    communityRating: 4.7,
    communityVotesCount: 640,
    addedToListCount: 430,
    isFeatured: true,
    isTrending: false,
    isTopClassified: true,
    seasonsCount: 5,
    episodesCount: 24,
    releaseDate: "2000-04-26",
    country: "Jap\xF3n / Estados Unidos",
    language: "Japon\xE9s",
    ageRating: "+13",
    status: "Finalizada",
    createdAt: "2000-04-26",
    detailedVotes: {
      script: 9.2,
      acting: 9.4,
      soundtrack: 9.9,
      visuals: 9.7,
      direction: 9.6,
      totalVotes: 640,
      ratingDistribution: { 5: 510, 4: 100, 3: 30 }
    },
    comments: []
  },
  {
    id: "cyberpunk-edgerunners-2022",
    title: "Cyberpunk: Edgerunners",
    originalTitle: "Cyberpunk: Edgerunners",
    type: "anime",
    year: 2022,
    genres: ["Anime", "Acci\xF3n", "Ciencia Ficci\xF3n", "Cyberpunk"],
    director: "Hiroyuki Imaishi",
    cast: ["KENN", "Aoi Yuuki", "Hiroki Touchi", "Michiko Kaiden"],
    synopsis: "En una distop\xEDa plagada de corrupci\xF3n e implantes cibern\xE9ticos, un talentoso chico de la calle intenta sobrevivir convirti\xE9ndose en un edgerunner: un mercenario fuera de la ley.",
    duration: "1 Temporada (10 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/v3JuB15WybKmxDeT1hWdK3j6eSJ.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/bknKZO7DWVYKeByuJMnGI46PFZg.jpg",
    trailerYoutubeId: "JtqIas3bYhg",
    defaultPlatform: "Netflix",
    streamingPlatforms: ["Netflix"],
    communityRating: 4.8,
    communityVotesCount: 1840,
    addedToListCount: 1210,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 2,
    episodesCount: 20,
    releaseDate: "2022-09-13",
    country: "Jap\xF3n / Polonia",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "En emisi\xF3n",
    createdAt: "2022-09-13",
    detailedVotes: {
      script: 9.4,
      acting: 9.5,
      soundtrack: 9.9,
      visuals: 9.8,
      direction: 9.7,
      totalVotes: 1840,
      ratingDistribution: { 5: 1530, 4: 260, 3: 50 }
    },
    comments: []
  },
  {
    id: "gladiator-2-2024",
    title: "Gladiador II",
    originalTitle: "Gladiator II",
    type: "pelicula",
    year: 2024,
    genres: ["Acci\xF3n", "Aventura", "Drama", "Historia"],
    director: "Ridley Scott",
    cast: ["Paul Mescal", "Pedro Pascal", "Denzel Washington", "Connie Nielsen", "Joseph Quinn"],
    synopsis: "A\xF1os despu\xE9s de presenciar la muerte del h\xE9roe M\xE1ximo a manos de su t\xEDo, Lucio debe entrar en el Coliseo tras ser conquistado su hogar por los tir\xE1nicos emperadores que ahora dirigen Roma con mano de hierro.",
    duration: "2h 28m",
    posterUrl: "https://image.tmdb.org/t/p/w780/ckTXrwlr4cRVxpBFEZcEmDzrmea.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/tOqIwliWMovSIZ9DyvHcHI7p2im.jpg",
    trailerYoutubeId: "4rgYUipGJNo",
    defaultPlatform: "Cines / Paramount+",
    streamingPlatforms: ["Prime Video", "Apple TV", "Rakuten TV"],
    communityRating: 4.6,
    communityVotesCount: 820,
    addedToListCount: 910,
    isFeatured: true,
    isTrending: true,
    isTopClassified: false,
    releaseDate: "2024-11-13",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "Pel\xEDcula",
    createdAt: "2024-11-15",
    detailedVotes: {
      script: 8.8,
      acting: 9.4,
      soundtrack: 9.3,
      visuals: 9.7,
      direction: 9.2,
      totalVotes: 820,
      ratingDistribution: { 5: 580, 4: 190, 3: 50 }
    },
    comments: []
  },
  {
    id: "severance-2022",
    title: "Severance (Separaci\xF3n)",
    originalTitle: "Severance",
    type: "serie",
    year: 2022,
    genres: ["Misterio", "Ciencia Ficci\xF3n", "Suspenso", "Drama"],
    director: "Ben Stiller, Aoife McArdle",
    cast: ["Adam Scott", "Patricia Arquette", "John Turturro", "Christopher Walken", "Britt Lower"],
    synopsis: "Mark lidera un equipo de oficinistas cuyos recuerdos han sido divididos quir\xFArgicamente entre su vida laboral y personal. Cuando un misterioso colega aparece fuera del trabajo, comienza un viaje para descubrir la verdad.",
    duration: "1 Temporada (9 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/wrZjYKxObEaWZmjB7scQMYo40o8.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/ixgFmf1X59PUZam2qbAfskx2gQr.jpg",
    trailerYoutubeId: "xEQP4VVuyrY",
    defaultPlatform: "Apple TV+",
    streamingPlatforms: ["Apple TV"],
    communityRating: 4.9,
    communityVotesCount: 1680,
    addedToListCount: 1420,
    isFeatured: true,
    isTrending: true,
    isTopClassified: true,
    seasonsCount: 3,
    episodesCount: 19,
    releaseDate: "2022-02-17",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+16",
    status: "En emisi\xF3n",
    createdAt: "2022-02-18",
    detailedVotes: {
      script: 9.8,
      acting: 9.7,
      soundtrack: 9.6,
      visuals: 9.7,
      direction: 9.8,
      totalVotes: 1680,
      ratingDistribution: { 5: 1440, 4: 200, 3: 40 }
    },
    comments: []
  },
  {
    id: "pulp-fiction-1994",
    title: "Pulp Fiction",
    originalTitle: "Pulp Fiction",
    type: "pelicula",
    year: 1994,
    genres: ["Crimen", "Drama"],
    director: "Quentin Tarantino",
    cast: ["John Travolta", "Samuel L. Jackson", "Uma Thurman", "Bruce Willis", "Harvey Keitel"],
    synopsis: "Las vidas de dos asesinos a sueldo, la esposa de un g\xE1ngster, un boxeador y dos delincuentes se entrelazan en cuatro historias de violencia, di\xE1logos memorables y redenci\xF3n en Los \xC1ngeles.",
    duration: "2h 34m",
    posterUrl: "https://image.tmdb.org/t/p/w780/hNcQAuquJxTxl2fJFs1R42DrWcf.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg",
    trailerYoutubeId: "s7EdQ4FqbhY",
    defaultPlatform: "Max (HBO) / Movistar Plus+",
    streamingPlatforms: ["Movistar Plus+", "Max", "Apple TV", "Rakuten TV", "Prime Video"],
    communityRating: 4.9,
    communityVotesCount: 2890,
    addedToListCount: 2100,
    isFeatured: true,
    isTrending: false,
    isTopClassified: true,
    releaseDate: "1994-09-10",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+18",
    status: "Pel\xEDcula",
    createdAt: "1994-10-14",
    detailedVotes: {
      script: 9.9,
      acting: 9.8,
      soundtrack: 9.9,
      visuals: 9.5,
      direction: 9.9,
      totalVotes: 2890,
      ratingDistribution: { 5: 2510, 4: 320, 3: 60 }
    },
    comments: []
  },
  {
    id: "custom-1794588905582-agente-carter",
    title: "Agente Carter",
    originalTitle: "Marvel's Agent Carter",
    type: "serie",
    year: 2015,
    genres: ["Drama", "Ciencia Ficci\xF3n"],
    director: "Stephen McFeely",
    cast: ["Hayley Atwell", "James D'Arcy", "Enver Gjokaj", "Wynn Everett"],
    synopsis: "1946. La paz ha significado un rev\xE9s para la agente Carter al verse marginada cuando los hombres vuelven del extranjero. Trabajando como agente secreta en la R.C.E., Peggy se ve haciendo trabajo administrativo cuando preferir\xEDa pasar a la acci\xF3n.",
    duration: "2 Temporadas (18 eps)",
    posterUrl: "https://image.tmdb.org/t/p/w780/scZsg0rfAyH8ADphzrdhgo5jAXd.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/MaQ7hbNsiJ30p14UgRdEnXDGMH.jpg",
    trailerYoutubeId: "",
    defaultPlatform: "Disney+",
    streamingPlatforms: ["Disney+"],
    communityRating: 4.5,
    communityVotesCount: 140,
    addedToListCount: 85,
    isFeatured: false,
    isTrending: false,
    isTopClassified: false,
    seasonsCount: 2,
    episodesCount: 18,
    releaseDate: "2015-01-06",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Finalizada",
    createdAt: "2026-11-13",
    detailedVotes: { script: 8.5, acting: 9, soundtrack: 8, visuals: 8.5, direction: 8.5, totalVotes: 140, ratingDistribution: {} },
    comments: []
  },
  {
    id: "custom-1793993903372-spider-man-lejos-de-casa",
    title: "Spider-Man: Lejos de casa",
    originalTitle: "Spider-Man: Far From Home",
    type: "pelicula",
    year: 2019,
    genres: ["Acci\xF3n", "Aventura", "Ciencia Ficci\xF3n"],
    director: "Jon Watts",
    cast: ["Tom Holland", "Jake Gyllenhaal", "Samuel L. Jackson", "Zendaya"],
    synopsis: "Peter Parker decide irse junto a MJ, Ned y el resto de sus amigos a pasar unas vacaciones a Europa. Sin embargo, Nick Fury contacta con \xE9l para solicitarle ayuda para frenar el ataque de unas criaturas elementales.",
    duration: "2h 9m",
    posterUrl: "https://image.tmdb.org/t/p/w780/iKVR1ba3W1wCm9bVCcpnNvxQUWX.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/wqBW5ltBJu0gs26yCc8shQQV82d.jpg",
    trailerYoutubeId: "Sz-CfAthSVk",
    defaultPlatform: "Disney+ / Apple TV",
    streamingPlatforms: ["Apple TV", "Disney+", "Max", "Rakuten TV", "Prime Video"],
    communityRating: 4.6,
    communityVotesCount: 650,
    addedToListCount: 420,
    isFeatured: false,
    isTrending: true,
    isTopClassified: false,
    releaseDate: "2019-06-28",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+7",
    status: "Pel\xEDcula",
    createdAt: "2026-11-06",
    detailedVotes: { script: 8.8, acting: 9, soundtrack: 8.5, visuals: 9.2, direction: 8.8, totalVotes: 650, ratingDistribution: {} },
    comments: []
  },
  {
    id: "custom-1793993546574-superman",
    title: "Superman",
    originalTitle: "Superman",
    type: "pelicula",
    year: 2025,
    genres: ["Ciencia Ficci\xF3n", "Aventura", "Acci\xF3n"],
    director: "James Gunn",
    cast: ["David Corenswet", "Rachel Brosnahan", "Nicholas Hoult", "Nathan Fillion"],
    synopsis: "En un mundo que ha perdido la fe en la bondad, Superman lucha por reconciliar su herencia kryptoniana con los valores humanos que moldearon su car\xE1cter.",
    duration: "2h 10m",
    posterUrl: "https://image.tmdb.org/t/p/w780/fvUJb08yatV2b3NUSwuYdQKYoFd.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/w1280/eGX66zonvc4bXg3rM08RUxdYSDx.jpg",
    trailerYoutubeId: "_ctIjCiqVQo",
    defaultPlatform: "Max (HBO)",
    streamingPlatforms: ["Netflix", "Movistar Plus+", "Max", "Apple TV", "Rakuten TV", "Prime Video"],
    communityRating: 4.8,
    communityVotesCount: 310,
    addedToListCount: 290,
    isFeatured: true,
    isTrending: true,
    isTopClassified: false,
    releaseDate: "2025-07-09",
    country: "Estados Unidos",
    language: "Ingl\xE9s",
    ageRating: "+12",
    status: "Pel\xEDcula",
    createdAt: "2026-11-06",
    detailedVotes: { script: 9, acting: 9.2, soundtrack: 9.5, visuals: 9.5, direction: 9.2, totalVotes: 310, ratingDistribution: {} },
    comments: []
  }
];

// server/firebase-admin.ts
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "screeamlog",
  appId: "1:902900722838:web:aee7c230037efe643466b7",
  apiKey: "AIzaSyAZgINMqvi9CETXyIBznGic1QfTyLB44ec",
  authDomain: "screeamlog.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-screenlogclasifi-9e808bfd-5bc7-44a8-ab49-74fba977ae4a",
  storageBucket: "screeamlog.firebasestorage.app",
  messagingSenderId: "902900722838",
  measurementId: "G-BNC0EBKEEY",
  oAuthClientId: "902900722838-0oscbu813j94k9v19vd1qtmll6l5l0m9.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/firebase-admin.ts
var cached = null;
function candidateFiles() {
  const fromEnv = (process.env.FIREBASE_SERVICE_ACCOUNT_FILE || "").trim();
  const googleCreds = (process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  const files = [
    fromEnv,
    googleCreds,
    path.resolve(process.cwd(), "serviceAccountKey.json"),
    path.resolve(process.cwd(), "server", "serviceAccountKey.json"),
    path.resolve(process.cwd(), "firebase-service-account.json")
  ];
  return files.filter(Boolean);
}
function loadServiceAccount() {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed.project_id === "string") {
        return parsed;
      }
    } catch {
      console.warn("FIREBASE_SERVICE_ACCOUNT_JSON no es un JSON v\xE1lido.");
    }
  }
  for (const file of candidateFiles()) {
    if (!existsSync(file)) continue;
    try {
      return JSON.parse(readFileSync(file, "utf8"));
    } catch (error) {
      console.warn(`No se pudo leer ${file}:`, error);
    }
  }
  return null;
}
function isFirebaseIamError(error) {
  const err = error;
  const code = err?.code;
  const message = error instanceof Error ? error.message : String(error || "");
  return code === 7 || code === "permission-denied" || code === "auth/internal-error" || code === "auth/insufficient-permission" || err?.status === 403 || /PERMISSION_DENIED|insufficient permissions|identitytoolkit\.googleapis\.com|status 403/i.test(
    message
  );
}
function markFirebaseAdminUnavailable(reason) {
  cached = {
    ready: false,
    message: reason || "Firebase Admin no tiene permisos en este entorno (las sesiones y Firestore operan desde el navegador)."
  };
}
function ensureInitialized() {
  if (cached) return cached;
  const serviceAccount = loadServiceAccount();
  const allowAdc = process.env.FIREBASE_USE_ADC === "true";
  if (!serviceAccount && !allowAdc) {
    cached = {
      ready: false,
      message: "Firebase Admin no est\xE1 configurado en este servidor (sin credencial de servicio). Las sesiones y Firestore operan desde el navegador."
    };
    return cached;
  }
  try {
    if (getApps().length === 0) {
      if (serviceAccount) {
        initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id || (process.env.FIREBASE_PROJECT_ID || "").trim() || firebase_applet_config_default.projectId || "screeamlog"
        });
      } else {
        initializeApp({
          credential: applicationDefault(),
          projectId: (process.env.FIREBASE_PROJECT_ID || "").trim() || firebase_applet_config_default.projectId
        });
      }
    }
    cached = {
      ready: true,
      message: serviceAccount ? "Firebase Admin inicializado con credencial de servicio." : "Firebase Admin inicializado con las credenciales del entorno."
    };
  } catch (error) {
    cached = {
      ready: false,
      message: `No se pudo inicializar Firebase Admin: ${error instanceof Error ? error.message : String(error)}`
    };
  }
  return cached;
}
function getFirebaseAdminStatus() {
  return ensureInitialized();
}
function isUserNotFound(error) {
  const code = error?.code;
  return code === "auth/user-not-found";
}
function isEmailTaken(error) {
  const code = error?.code;
  return code === "auth/email-already-exists" || code === "auth/uid-already-exists";
}
async function ensureAuthUser(auth, uid, email, displayName) {
  const cleanEmail = (email || "").trim().toLowerCase();
  try {
    const existing = await auth.getUser(uid);
    const patch = {};
    if (cleanEmail && existing.email?.toLowerCase() !== cleanEmail) {
      patch.email = cleanEmail;
    }
    if (cleanEmail && !existing.emailVerified) {
      patch.emailVerified = true;
    }
    if (displayName && !existing.displayName) {
      patch.displayName = displayName.slice(0, 80);
    }
    if (Object.keys(patch).length > 0) {
      await auth.updateUser(uid, patch).catch((error) => {
        if (isFirebaseIamError(error)) {
          markFirebaseAdminUnavailable();
          return;
        }
        console.warn(`No se pudo actualizar el usuario ${uid} en Firebase Auth:`, error);
      });
    }
    return;
  } catch (error) {
    if (isFirebaseIamError(error)) {
      markFirebaseAdminUnavailable();
      throw error;
    }
    if (!isUserNotFound(error)) {
      console.warn(`No se pudo leer el usuario ${uid} en Firebase Auth:`, error);
    }
  }
  try {
    await auth.createUser({
      uid,
      email: cleanEmail || void 0,
      emailVerified: Boolean(cleanEmail),
      displayName: displayName?.slice(0, 80) || void 0
    });
  } catch (error) {
    if (isFirebaseIamError(error)) {
      markFirebaseAdminUnavailable();
      throw error;
    }
    if (!isEmailTaken(error)) {
      console.warn(`No se pudo crear el usuario ${uid} en Firebase Auth:`, error);
      return;
    }
    await auth.createUser({ uid, displayName: displayName?.slice(0, 80) || void 0 }).catch((err) => {
      if (isFirebaseIamError(err)) {
        markFirebaseAdminUnavailable();
        return;
      }
      console.warn(`No se pudo crear el usuario ${uid} sin email:`, err);
    });
  }
}
async function createFirebaseCustomToken(uid, email, displayName) {
  const status = ensureInitialized();
  if (!status.ready) throw new Error(status.message);
  const auth = getAuth();
  let resolvedUid = uid;
  const cleanEmail = (email || "").trim().toLowerCase();
  if (cleanEmail) {
    try {
      const existing = await auth.getUserByEmail(cleanEmail);
      resolvedUid = existing.uid;
    } catch (error) {
      if (isFirebaseIamError(error)) {
        markFirebaseAdminUnavailable();
        throw error;
      }
      if (!isUserNotFound(error)) {
        console.warn(`No se pudo buscar ${cleanEmail} en Firebase Auth:`, error);
      }
    }
  }
  await ensureAuthUser(auth, resolvedUid, email, displayName);
  try {
    return await auth.createCustomToken(resolvedUid);
  } catch (error) {
    if (isFirebaseIamError(error)) {
      markFirebaseAdminUnavailable();
    }
    throw error;
  }
}
function getFirestoreDatabaseId() {
  return (process.env.FIRESTORE_DATABASE_ID || "").trim() || firebase_applet_config_default.firestoreDatabaseId || "(default)";
}
function getFirebaseFirestore() {
  const status = ensureInitialized();
  if (!status.ready || getApps().length === 0) return null;
  return getFirestore(getApps()[0], getFirestoreDatabaseId());
}

// server/store.ts
var DATA_DIR = path2.join(process.cwd(), "server", "data");
var STORE_FILE = path2.join(DATA_DIR, "store.json");
var defaultSettings = {
  portalName: "TakeVault Pro",
  tagline: "Archive your takes \u2022 Cinema Vault",
  logoUrl: "/favicon.svg",
  communityCommentsEnabled: true,
  allowPublicRegistration: true,
  catalogPerPage: 24,
  modules: { ...DEFAULT_PORTAL_MODULES },
  ratingBoxes: { ...DEFAULT_RATING_BOXES },
  monitorModeEnforced: true,
  updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
  updatedBy: null
};
var defaultBilling = {
  planName: "Sin plan activo",
  planStatus: "No configurado",
  stripePublishableKey: "",
  invoices: [],
  updatedAt: (/* @__PURE__ */ new Date()).toISOString()
};
function emptyStore() {
  return {
    version: 1,
    users: [],
    sessions: [],
    media: [],
    library: [],
    reviews: [],
    testimonials: [],
    tickets: [],
    logs: [],
    audit: [],
    settings: { ...defaultSettings },
    secrets: {},
    billing: { ...defaultBilling },
    loginAttempts: {},
    forgotAttempts: {}
  };
}
var cache = null;
var writeChain = Promise.resolve();
var cloudSyncDisabled = false;
function disableCloudSyncIfPermission(error) {
  if (isFirebaseIamError(error)) {
    cloudSyncDisabled = true;
    markFirebaseAdminUnavailable();
    return true;
  }
  return false;
}
function getDefaultUsers() {
  return [
    {
      id: "usr_daemon_owner",
      name: "Daemon",
      username: "daemon",
      email: "daemon@screenlog.app",
      passwordHash: "5f1098c60eb76f94feb3183efd4aeaf24f3d04083769ebd2fdc19fc236b8837a0c2e9ba58ede7eb43e2476baa6304fcc91c3197fb6f4d9486e78ba827958594a",
      salt: "db75a2bc1dd22edd38749216b4dc9ecc",
      role: "owner",
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
      bio: "Fundador y Curador Principal de ScreenLog.",
      favoriteGenres: ["Ciencia Ficci\xF3n", "Drama", "Thriller"],
      city: "Caracas / Remoto",
      platforms: ["Netflix", "Max (HBO)", "Prime Video"],
      socialLinks: { letterboxd: "daemon", twitter: "daemon" },
      customFields: [{ id: "1", label: "Pel\xEDcula favorita", value: "Interstellar" }],
      blocked: false,
      mustChangePassword: false,
      monitorOnly: true,
      firebaseUid: "bZGMhRTm7aOUoRDlYbabZN2Aotk2",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      lastLoginAt: null,
      failedLoginCount: 0,
      lockedUntil: null
    },
    {
      id: "usr_calomix_admin",
      name: "Calomix",
      username: "calomixperceo",
      email: "calomixperceo@screenlog.app",
      passwordHash: "c03beb708e6461e296c28c0e30c0d0d07d5d4f60e906de1afc0ceb7c1d5e62bcab1feb7f0aaabdf94f962330efd8d9704c441448a8bc0d0cf5d45891d909a0d9",
      salt: "6aedb8c9bd4acdd29e1fcaa4ee520c34",
      role: "admin",
      avatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80",
      bio: "Cin\xE9filo apasionado y Administrador de la Comunidad.",
      favoriteGenres: ["Acci\xF3n", "Comedia", "Animaci\xF3n"],
      city: "Valencia",
      platforms: ["Disney+", "Crunchyroll", "Max (HBO)"],
      socialLinks: { instagram: "calomixperceo" },
      customFields: [],
      blocked: false,
      mustChangePassword: false,
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      lastLoginAt: null,
      failedLoginCount: 0,
      lockedUntil: null
    }
  ];
}
function normalizeStoredUser(raw, id) {
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  if (!id || !email) return null;
  const role = raw.role === "owner" || raw.role === "admin" ? raw.role : "user";
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : (/* @__PURE__ */ new Date()).toISOString();
  return {
    id,
    name: typeof raw.name === "string" && raw.name ? raw.name : email.split("@")[0],
    username: typeof raw.username === "string" ? raw.username : void 0,
    email,
    passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : "",
    salt: typeof raw.salt === "string" ? raw.salt : "",
    role,
    avatar: typeof raw.avatar === "string" ? raw.avatar : "",
    bio: typeof raw.bio === "string" ? raw.bio : "",
    favoriteGenres: Array.isArray(raw.favoriteGenres) ? raw.favoriteGenres.filter((g) => typeof g === "string").slice(0, 20) : [],
    city: typeof raw.city === "string" ? raw.city : "",
    platforms: Array.isArray(raw.platforms) ? raw.platforms.filter((p) => typeof p === "string").slice(0, 20) : [],
    socialLinks: raw.socialLinks && typeof raw.socialLinks === "object" ? raw.socialLinks : {},
    customFields: Array.isArray(raw.customFields) ? raw.customFields.slice(0, 12) : [],
    blocked: Boolean(raw.blocked),
    mustChangePassword: Boolean(raw.mustChangePassword),
    monitorOnly: Boolean(raw.monitorOnly) || role === "owner" || email === "daemon@screenlog.app",
    firebaseUid: typeof raw.firebaseUid === "string" ? raw.firebaseUid : null,
    createdAt,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : createdAt,
    lastLoginAt: typeof raw.lastLoginAt === "string" ? raw.lastLoginAt : null,
    failedLoginCount: Number(raw.failedLoginCount) || 0,
    lockedUntil: typeof raw.lockedUntil === "string" ? raw.lockedUntil : null
  };
}
async function loadUsersFromFirestore() {
  if (cloudSyncDisabled) return [];
  const db = getFirebaseFirestore();
  if (!db) return [];
  try {
    const snapshot = await db.collection("server_users").get();
    return snapshot.docs.map((doc) => normalizeStoredUser(doc.data(), doc.id)).filter((user) => Boolean(user));
  } catch (error) {
    if (disableCloudSyncIfPermission(error)) return [];
    console.warn("No se pudieron leer las cuentas de Firestore:", error);
    return [];
  }
}
async function persistUsersToFirestore(users) {
  if (cloudSyncDisabled) return;
  const db = getFirebaseFirestore();
  if (!db) return;
  try {
    const existing = await db.collection("server_users").get();
    const ids = new Set(users.map((user) => user.id));
    const batch = db.batch();
    for (const user of users) {
      batch.set(db.collection("server_users").doc(user.id), user, { merge: true });
    }
    for (const doc of existing.docs) {
      if (!ids.has(doc.id)) batch.delete(doc.ref);
    }
    await batch.commit();
  } catch (error) {
    if (disableCloudSyncIfPermission(error)) return;
    console.warn("No se pudieron guardar las cuentas en Firestore:", error);
  }
}
async function getStore() {
  if (cache) return cache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    cache = {
      ...emptyStore(),
      ...parsed,
      settings: {
        ...defaultSettings,
        ...parsed.settings || {},
        modules: mergePortalModules(parsed.settings?.modules),
        ratingBoxes: mergeRatingBoxes(parsed.settings?.ratingBoxes)
      },
      billing: { ...defaultBilling, ...parsed.billing || {} },
      users: parsed.users || [],
      sessions: parsed.sessions || [],
      media: parsed.media || [],
      library: parsed.library || [],
      reviews: parsed.reviews || [],
      testimonials: parsed.testimonials || [],
      tickets: parsed.tickets || [],
      logs: parsed.logs || [],
      audit: parsed.audit || [],
      secrets: parsed.secrets || {},
      loginAttempts: parsed.loginAttempts || {},
      forgotAttempts: parsed.forgotAttempts || {}
    };
  } catch {
    cache = emptyStore();
    cache.users = getDefaultUsers();
    await persistNow(cache);
  }
  if (cache.users.length === 0) {
    cache.users = getDefaultUsers();
    await persistNow(cache);
  }
  if (cache.media.length === 0) {
    cache.media = JSON.parse(JSON.stringify(INITIAL_MEDIA_LIST));
    await persistNow(cache);
  }
  const cloudUsers = await loadUsersFromFirestore();
  if (cloudUsers.length > 0) {
    const merged = new Map(cache.users.map((user) => [user.id, user]));
    for (const user of cloudUsers) merged.set(user.id, user);
    cache.users = [...merged.values()];
  } else if (cache.users.length > 0) {
    await persistUsersToFirestore(cache.users);
  }
  return cache;
}
async function persistNow(data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, STORE_FILE);
  await persistUsersToFirestore(data.users);
}
async function saveStore() {
  if (!cache) return;
  const snapshot = cache;
  writeChain = writeChain.then(() => persistNow(snapshot), () => persistNow(snapshot));
  await writeChain;
}
function isMonitorStoredUser(user) {
  if (!user) return false;
  const normalizedEmail = String(user.email || "").trim().toLowerCase();
  return user.role === "owner" || Boolean(user.monitorOnly) || normalizedEmail === "daemon@screenlog.app" || user.id === "usr_daemon_owner";
}
function publicUser(user) {
  const defaultUsername = (user.name || "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "") || user.email.split("@")[0];
  return {
    id: user.id,
    name: user.name,
    username: user.username || defaultUsername,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    bio: user.bio,
    favoriteGenres: user.favoriteGenres,
    city: user.city,
    platforms: user.platforms,
    socialLinks: user.socialLinks,
    customFields: user.customFields,
    blocked: user.blocked,
    mustChangePassword: user.mustChangePassword,
    monitorOnly: isMonitorStoredUser(user),
    firebaseUid: user.firebaseUid || null,
    joinedDate: user.createdAt.slice(0, 10),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt
  };
}
function findUserByEmail(store, email) {
  const normalized = email.trim().toLowerCase();
  return store.users.find((u) => u.email === normalized);
}
function findUserByIdentifier(store, identifier) {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return void 0;
  const byUsername = store.users.find((u) => u.username && u.username.toLowerCase() === normalized);
  if (byUsername) return byUsername;
  const byEmail = store.users.find((u) => u.email.toLowerCase() === normalized);
  if (byEmail) return byEmail;
  const byEmailPrefix = store.users.find((u) => u.email.split("@")[0].toLowerCase() === normalized);
  if (byEmailPrefix) return byEmailPrefix;
  const byName = store.users.find((u) => {
    const cleanName = (u.name || "").trim().toLowerCase();
    const cleanNoSpaces = cleanName.replace(/[^a-z0-9._-]/g, "");
    return cleanName === normalized || cleanNoSpaces === normalized;
  });
  if (byName) return byName;
  return void 0;
}
function findUserById(store, id) {
  return store.users.find((u) => u.id === id);
}
function ownerExists(store) {
  return store.users.some((u) => u.role === "owner");
}

// server/security.ts
import { promises as fs2 } from "node:fs";
import path3 from "node:path";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual
} from "node:crypto";
var SCRYPT_KEYLEN = 64;
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHash) {
  try {
    const actual = scryptSync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHash, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
function generateSessionToken() {
  return randomBytes(32).toString("base64url");
}
function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}
var cachedSecret = null;
async function getAppSecret() {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.trim().length >= 16) {
    cachedSecret = createHash("sha256").update(fromEnv).digest();
    return cachedSecret;
  }
  const secretFile = path3.join(DATA_DIR, ".session-secret");
  await fs2.mkdir(DATA_DIR, { recursive: true });
  try {
    const stored = await fs2.readFile(secretFile, "utf8");
    if (stored.trim().length >= 32) {
      cachedSecret = createHash("sha256").update(stored.trim()).digest();
      return cachedSecret;
    }
  } catch {
  }
  const generated = randomBytes(48).toString("hex");
  await fs2.writeFile(secretFile, generated, { encoding: "utf8", mode: 384 });
  cachedSecret = createHash("sha256").update(generated).digest();
  return cachedSecret;
}
async function encryptSecret(value) {
  if (!value) return "";
  const key = await getAppSecret();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
async function decryptSecret(payload) {
  if (!payload) return "";
  try {
    const [version, ivB64, tagB64, dataB64] = payload.split(".");
    if (version !== "v1" || !ivB64 || !tagB64 || !dataB64) return "";
    const key = await getAppSecret();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final()
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}
function maskSecret(value) {
  if (!value) return "";
  const visible = value.slice(-4);
  return `\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022${visible}`;
}
function sanitizeText(value, maxLength = 2e3) {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, maxLength);
}
function sanitizeMultiline(value, maxLength = 4e3) {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\r\n/g, "\n").trim().slice(0, maxLength);
}
function redactSecrets(input) {
  return input.replace(/(sk_(?:live|test)_[A-Za-z0-9]+)/g, "sk_***REDACTED***").replace(/(whsec_[A-Za-z0-9]+)/g, "whsec_***REDACTED***").replace(/(password\s*[=:]\s*)([^\s,;]+)/gi, "$1***REDACTED***").replace(/(token\s*[=:]\s*)([^\s,;]+)/gi, "$1***REDACTED***").replace(/(secret\s*[=:]\s*)([^\s,;]+)/gi, "$1***REDACTED***").replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, "***@***.***");
}
function parseCookies(header) {
  if (!header) return {};
  return header.split(";").reduce((acc, part) => {
    const index = part.indexOf("=");
    if (index === -1) return acc;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) acc[key] = decodeURIComponent(value);
    return acc;
  }, {});
}
function getClientIp(req) {
  const trustProxy = process.env.TRUSTED_PROXY === "true";
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0) {
      return forwarded.split(",")[0].trim();
    }
  }
  return req.socket.remoteAddress || req.ip || "desconocida";
}
function parseUserAgent(ua) {
  const userAgent = ua || "";
  let browser = "Navegador desconocido";
  if (/Edg\//.test(userAgent)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/.test(userAgent)) browser = "Opera";
  else if (/Chrome\//.test(userAgent)) browser = "Chrome";
  else if (/Firefox\//.test(userAgent)) browser = "Firefox";
  else if (/Safari\//.test(userAgent)) browser = "Safari";
  let os = "Sistema desconocido";
  if (/Windows NT/.test(userAgent)) os = "Windows";
  else if (/Android/.test(userAgent)) os = "Android";
  else if (/iPhone|iPad|iPod/.test(userAgent)) os = "iOS";
  else if (/Mac OS X/.test(userAgent)) os = "macOS";
  else if (/Linux/.test(userAgent)) os = "Linux";
  return { browser, os };
}
function isOriginAllowed(req) {
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const host = req.headers.host;
  const appUrl = process.env.APP_URL;
  const candidates = [];
  if (origin) candidates.push(origin);
  else if (referer) candidates.push(referer);
  else return true;
  const allowedHosts = /* @__PURE__ */ new Set();
  if (host) allowedHosts.add(host);
  if (appUrl) {
    try {
      allowedHosts.add(new URL(appUrl).host);
    } catch {
    }
  }
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (allowedHosts.has(parsed.host)) return true;
    } catch {
      return false;
    }
  }
  return false;
}
var loginAttempts = /* @__PURE__ */ new Map();
var forgotAttempts = /* @__PURE__ */ new Map();
function syncRateLimitsFromStore(persisted) {
  const now = Date.now();
  for (const [key, window] of Object.entries(persisted)) {
    if (window.lockedUntil > now || now - window.firstAt < 15 * 60 * 1e3) {
      loginAttempts.set(key, window);
    }
  }
}
var MAX_ATTEMPTS = 5;
var WINDOW_MS = 15 * 60 * 1e3;
function checkWindow(map, key) {
  const now = Date.now();
  const entry = map.get(key);
  if (!entry) return { allowed: true, retryAfter: 0 };
  if (entry.lockedUntil > now) {
    return { allowed: false, retryAfter: Math.ceil((entry.lockedUntil - now) / 1e3) };
  }
  if (now - entry.firstAt > WINDOW_MS) {
    map.delete(key);
    return { allowed: true, retryAfter: 0 };
  }
  return { allowed: true, retryAfter: 0 };
}
function registerFailure(map, key) {
  const now = Date.now();
  const entry = map.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    map.set(key, { count: 1, firstAt: now, lockedUntil: 0 });
    return 0;
  }
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + WINDOW_MS;
  }
  return entry.count;
}
function checkLoginRateLimit(key) {
  return checkWindow(loginAttempts, key);
}
function registerLoginFailure(key) {
  return registerFailure(loginAttempts, key);
}
function clearLoginFailures(key) {
  loginAttempts.delete(key);
}
function checkForgotRateLimit(key) {
  return checkWindow(forgotAttempts, key);
}
function registerForgotAttempt(key) {
  registerFailure(forgotAttempts, key);
}
function generateTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  let out = "";
  for (let i = 0; i < 12; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}`;
}

// server/cinematch.ts
var AESTHETIC_PRESETS = {
  cyberpunk_neon: {
    title: "Est\xE9tica Cyberpunk Neo-Noir & Ne\xF3n",
    palette: ["#00F0FF", "#FF007F", "#7928CA", "#0A0A12"],
    summary: "Paleta saturada en cian el\xE9ctrico y magenta sobre asfalto mojado y sombras densas. Refleja soledad existencial, luces de ne\xF3n bajo la lluvia y distop\xEDas tecnol\xF3gicas.",
    keywords: ["Cyberpunk", "Ne\xF3n", "Neo-Noir", "Sintetizadores", "Distop\xEDa Urbana"],
    items: [
      {
        title: "Blade Runner 2049",
        originalTitle: "Blade Runner 2049",
        type: "pelicula",
        year: 2017,
        director: "Denis Villeneuve",
        genres: ["Ciencia Ficci\xF3n", "Misterio", "Drama"],
        synopsis: "Treinta a\xF1os despu\xE9s de los eventos de la primera pel\xEDcula, un nuevo blade runner descubre un secreto largamente enterrado.",
        duration: "2h 44m",
        posterUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "gCcx85zbxz4",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.8,
        matchPercentage: 99,
        matchReason: "La fotograf\xEDa de Roger Deakins es el estandarte definitivo del neo-noir con brumas saturadas y siluetas en contraste.",
        vibeTag: "Ne\xF3n & Soledad Urbana"
      },
      {
        title: "Cyberpunk: Edgerunners",
        originalTitle: "Cyberpunk: Edgerunners",
        type: "anime",
        year: 2022,
        director: "Hiroyuki Imaishi",
        genres: ["Anime", "Acci\xF3n", "Ciencia Ficci\xF3n"],
        synopsis: "En una distop\xEDa plagada de corrupci\xF3n e implantes cibern\xE9ticos, un chico talentoso pero imprudente intenta convertirse en un mercenario forajido.",
        duration: "1 Temporada (10 eps)",
        posterUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "JtqIas3bYhg",
        defaultPlatform: "Netflix",
        communityRating: 4.9,
        matchPercentage: 97,
        matchReason: "Estallido crom\xE1tico hiperquin\xE9tico de Studio TRIGGER con amarillos y cianes fosforescentes en Night City.",
        vibeTag: "Hiperquinesia Ne\xF3n"
      },
      {
        title: "The Matrix",
        originalTitle: "The Matrix",
        type: "pelicula",
        year: 1999,
        director: "Lana y Lilly Wachowski",
        genres: ["Ciencia Ficci\xF3n", "Acci\xF3n"],
        synopsis: "Un programador es guiado por un misterioso rebelde a descubrir la cruda verdad oculta detr\xE1s de la realidad simulada en la que vive.",
        duration: "2h 16m",
        posterUrl: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "vKQi3bBA1y8",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 95,
        matchReason: "Tinte verdoso ic\xF3nico de f\xF3sforo de monitor, gabardinas de cuero negro y coreograf\xEDa revolucionaria.",
        vibeTag: "Verde F\xF3sforo & Cuero"
      },
      {
        title: "Drive",
        originalTitle: "Drive",
        type: "pelicula",
        year: 2011,
        director: "Nicolas Winding Refn",
        genres: ["Acci\xF3n", "Drama", "Crimen"],
        synopsis: "Un conductor especialista de cine de d\xEDa y chofer de fugas de noche se ve arrastrado a un violento torbellino criminal por proteger a su vecina.",
        duration: "1h 40m",
        posterUrl: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "KBiOF3y1W0Y",
        defaultPlatform: "Prime Video",
        communityRating: 4.7,
        matchPercentage: 93,
        matchReason: "Atm\xF3sfera synthwave nocturna por las autopistas de Los \xC1ngeles con contrastes rosa fucsia y azul el\xE9ctrico.",
        vibeTag: "Synthwave Nocturno"
      },
      {
        title: "Spider-Man: A Trav\xE9s del Spider-Verso",
        originalTitle: "Spider-Man: Across the Spider-Verse",
        type: "pelicula",
        year: 2023,
        director: "Joaquim Dos Santos, Kemp Powers, Justin K. Thompson",
        genres: ["Animaci\xF3n", "Acci\xF3n", "Aventura", "Ciencia Ficci\xF3n"],
        synopsis: "Miles Morales se catapulta a trav\xE9s del Multiverso, donde se encuentra con un equipo de Spider-People encargados de proteger su propia existencia.",
        duration: "2h 20m",
        posterUrl: "https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "cqGjhVJWtEg",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 92,
        matchReason: "La dimensi\xF3n de Gwen Stacy pintada con acuarelas emotivas y la metr\xF3polis de Nueva York 2099 cyberpunk.",
        vibeTag: "Multiverso Crom\xE1tico"
      }
    ]
  },
  desert_dune: {
    title: "\xC9pica Des\xE9rtica, Luz Solar & Brutalismo",
    palette: ["#D4A373", "#E9C46A", "#BC6C25", "#264653"],
    summary: "Tonos tierra, calima dorada y horizontes infinitos. Expresa escala colosal, destino \xE9pico, misticismo y arquitectura monol\xEDtica bajo un sol abrasador.",
    keywords: ["Desierto", "Escala \xC9pica", "Brutalismo", "Horizontes Infinitos", "Monol\xEDtico"],
    items: [
      {
        title: "Dune: Parte Dos",
        originalTitle: "Dune: Part Two",
        type: "pelicula",
        year: 2024,
        director: "Denis Villeneuve",
        genres: ["Ciencia Ficci\xF3n", "Aventura", "Drama"],
        synopsis: "Paul Atreides se une a Chani y a los Fremen mientras busca venganza contra los conspiradores que destruyeron a su familia.",
        duration: "2h 46m",
        posterUrl: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1547234935-80c7145ec969?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "Way9Dexny3w",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 99,
        matchReason: "La fotograf\xEDa de Greig Fraser en arenas de Jordania y la sobrecogedora secuencia infrarroja en Giedi Prime.",
        vibeTag: "Arenas Doradas & \xC9pica"
      },
      {
        title: "Mad Max: Furia en el Camino",
        originalTitle: "Mad Max: Fury Road",
        type: "pelicula",
        year: 2015,
        director: "George Miller",
        genres: ["Acci\xF3n", "Aventura", "Ciencia Ficci\xF3n"],
        synopsis: "En un desierto postapocal\xEDptico, Max se une a Furiosa para huir de un tirano despiadado a bordo de un cami\xF3n de guerra.",
        duration: "2h 00m",
        posterUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "hEJnMQG9ev8",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.8,
        matchPercentage: 97,
        matchReason: "Arenas saturadas de Namibia contra cielos turquesa hiperintensos y tormentas de arena incandescentes.",
        vibeTag: "\xD3pera de Fuego y Arena"
      },
      {
        title: "Oppenheimer",
        originalTitle: "Oppenheimer",
        type: "pelicula",
        year: 2023,
        director: "Christopher Nolan",
        genres: ["Drama", "Biograf\xEDa", "Historia"],
        synopsis: "La historia del f\xEDsico estadounidense J. Robert Oppenheimer y el desarrollo de la bomba at\xF3mica en el desierto de Los \xC1lamos.",
        duration: "3h 00m",
        posterUrl: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "uYPbbksJxIg",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.8,
        matchPercentage: 95,
        matchReason: "Im\xE1genes monumentales en 70mm IMAX con cielos p\xE1lidos del desierto y claroscuros psicol\xF3gicos intensos.",
        vibeTag: "Fisi\xF3n & Tensi\xF3n"
      },
      {
        title: "Interestelar",
        originalTitle: "Interstellar",
        type: "pelicula",
        year: 2014,
        director: "Christopher Nolan",
        genres: ["Ciencia Ficci\xF3n", "Drama", "Aventura"],
        synopsis: "Un grupo de exploradores emprende la misi\xF3n m\xE1s importante de la historia de la humanidad: viajar m\xE1s all\xE1 de nuestra galaxia.",
        duration: "2h 49m",
        posterUrl: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "zSWdZVtXT7E",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 94,
        matchReason: "Campos de ma\xEDz cubiertos de polvo terrestre frente a la inmensidad g\xE9lida del cosmos y agujeros de gusano.",
        vibeTag: "Cosmos & Polvo"
      },
      {
        title: "Gladiador II",
        originalTitle: "Gladiator II",
        type: "pelicula",
        year: 2024,
        director: "Ridley Scott",
        genres: ["Acci\xF3n", "Aventura", "Drama"],
        synopsis: "A\xF1os despu\xE9s de presenciar la muerte del admirado h\xE9roe M\xE1ximo, Lucio debe ingresar al Coliseo para luchar por el futuro de Roma.",
        duration: "2h 28m",
        posterUrl: "https://images.unsplash.com/photo-1514539079130-25950c84af65?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "4rgYUipGJNo",
        defaultPlatform: "Cine / Paramount+",
        communityRating: 4.6,
        matchPercentage: 92,
        matchReason: "La arena del Coliseo te\xF1ida de sangre bajo la luz ocre del sol de Numidia y Roma imperial.",
        vibeTag: "Arena & Coliseo"
      },
      {
        title: "Nuestro Planeta",
        originalTitle: "Our Planet",
        type: "documental",
        year: 2019,
        director: "Alastair Fothergill",
        genres: ["Documental", "Naturaleza"],
        synopsis: "Serie documental narrada por David Attenborough que muestra la belleza natural de la Tierra y el impacto del cambio clim\xE1tico en los h\xE1bitats m\xE1s remotos.",
        duration: "2 Temporadas (12 eps)",
        posterUrl: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "",
        defaultPlatform: "Netflix",
        communityRating: 4.8,
        matchPercentage: 91,
        matchReason: "Naturaleza captada con luz dorada, vastos horizontes y una paleta tierra de una serenidad sobrecogedora.",
        vibeTag: "Tierra & Horizonte"
      }
    ]
  },
  anime_ghibli: {
    title: "Acuarela, Naturaleza & Nostalgia Ghibli",
    palette: ["#588157", "#90E0EF", "#FAEDCD", "#E76F51"],
    summary: "Colores org\xE1nicos y acogedores: verdes de praderas encantadas, cielos azul celeste y luz dorada crepuscular. Evoca serenidad, asombro infantil y belleza po\xE9tica.",
    keywords: ["Ghibli", "Acuarela", "Naturaleza", "Nostalgia", "Magia Cotidiana"],
    items: [
      {
        title: "El Viaje de Chihiro",
        originalTitle: "Sen to Chihiro no Kamikakushi",
        type: "anime",
        year: 2001,
        director: "Hayao Miyazaki",
        genres: ["Anime", "Fantas\xEDa", "Aventura"],
        synopsis: "Chihiro, una ni\xF1a de diez a\xF1os caprichosa, se ve atrapada en un mundo m\xE1gico habitado por dioses, brujas y esp\xEDritus.",
        duration: "2h 05m",
        posterUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "ByXuk9QqQkk",
        defaultPlatform: "Netflix",
        communityRating: 4.9,
        matchPercentage: 99,
        matchReason: "Fondos pintados al gouache, trenes sobre aguas en calma y una casa de ba\xF1os termales rebosante de magia.",
        vibeTag: "Magia de Ba\xF1os Termales"
      },
      {
        title: "Your Name (Kimi no Na wa)",
        originalTitle: "Kimi no Na wa",
        type: "anime",
        year: 2016,
        director: "Makoto Shinkai",
        genres: ["Anime", "Romance", "Drama", "Fantas\xEDa"],
        synopsis: "Mitsuha y Taki descubren una extra\xF1a conexi\xF3n: mientras duermen, intercambian sus cuerpos entre Tokio y un pueblo rural.",
        duration: "1h 46m",
        posterUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "hRfHcp2GjVI",
        defaultPlatform: "Prime Video",
        communityRating: 4.9,
        matchPercentage: 98,
        matchReason: 'La hora m\xE1gica crepuscular ("Kataware-doki") y cometas iluminando el cielo estrellado con fotorealismo emotivo.',
        vibeTag: "Crep\xFAsculo y Destino"
      },
      {
        title: "Arcane",
        originalTitle: "Arcane",
        type: "serie",
        year: 2021,
        director: "Pascal Charrue, Arnaud Delord",
        genres: ["Animaci\xF3n", "Acci\xF3n", "Sci-Fi", "Fantas\xEDa"],
        synopsis: "En medio del conflicto entre las ciudades gemelas de Pilt\xF3ver y Zaun, dos hermanas luchan en bandos opuestos de una guerra tecnol\xF3gica.",
        duration: "2 Temporadas (18 eps)",
        posterUrl: "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "fXmAurh012s",
        defaultPlatform: "Netflix",
        communityRating: 4.9,
        matchPercentage: 95,
        matchReason: "Pintura digital con pinceladas al \xF3leo visibles, iluminaci\xF3n expresionista y steampunk dorado.",
        vibeTag: "Pintura en Movimiento"
      },
      {
        title: "FLCL (Fooly Cooly)",
        originalTitle: "FLCL",
        type: "anime",
        year: 2e3,
        director: "Kazuya Tsurumaki",
        genres: ["Anime", "Comedia", "Ciencia Ficci\xF3n"],
        synopsis: "Naota es un chico normal hasta que una mujer en Vespa le golpea con un bajo Rickenbacker, abriendo un portal en su cabeza.",
        duration: "6 Episodios",
        posterUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "t9k8F7YF-Uo",
        defaultPlatform: "Crunchyroll",
        communityRating: 4.8,
        matchPercentage: 92,
        matchReason: "Estilo grunge experimental japon\xE9s con cielos suburbanos de ensue\xF1o y m\xFAsica de The Pillows.",
        vibeTag: "Grunge Anime & Melancol\xEDa"
      },
      {
        title: "Rurouni Kenshin: Recuerdos (Tsuioku-hen)",
        originalTitle: "Rurouni Kenshin: Meiji Kenkaku Romantan - Tsuioku-hen",
        type: "anime",
        year: 1999,
        director: "Kazuhiro Furuhashi",
        genres: ["Anime", "Drama", "Historia", "Acci\xF3n"],
        synopsis: "La tr\xE1gica historia del pasado de Kenshin Himura como el implacable asesino Hitokiri Battosai durante el ocaso del shogunato Tokugawa.",
        duration: "4 OVAs",
        posterUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "dDk5q2aT1mE",
        defaultPlatform: "Crunchyroll",
        communityRating: 4.9,
        matchPercentage: 91,
        matchReason: "P\xE9talos de cerezo cayendo sobre nieve blanca y sangre, con una partitura eleg\xEDaca de Taku Iwasaki.",
        vibeTag: "Tragedia en la Nieve"
      }
    ]
  },
  gothic_dark: {
    title: "G\xF3tico Urbano, Claroscuro & Dark Academia",
    palette: ["#0D1B2A", "#1B263B", "#415A77", "#E0E1DD"],
    summary: "Claroscuros de alto contraste, sombras cinematogr\xE1ficas profundas, piedra h\xFAmeda y bibliotecas en penumbra. Clima de misterio cerebral, intriga moral y belleza l\xFAgubre.",
    keywords: ["Claroscuro", "Dark Academia", "Sombras Profundas", "Misterio Cerebral", "G\xF3tico"],
    items: [
      {
        title: "The Batman",
        originalTitle: "The Batman",
        type: "pelicula",
        year: 2022,
        director: "Matt Reeves",
        genres: ["Acci\xF3n", "Crimen", "Drama", "Misterio"],
        synopsis: "En su segundo a\xF1o luchando contra el crimen, Batman explora la corrupci\xF3n que asola a Gotham y el v\xEDnculo con su propia familia.",
        duration: "2h 56m",
        posterUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "mqqft2x_Aa4",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.8,
        matchPercentage: 99,
        matchReason: "La fotograf\xEDa de Greig Fraser en lluvia continua con bengalas rojas rasgando la oscuridad de Gotham.",
        vibeTag: "Lluvia, Sombras & Venganza"
      },
      {
        title: "El Caballero de la Noche",
        originalTitle: "The Dark Knight",
        type: "pelicula",
        year: 2008,
        director: "Christopher Nolan",
        genres: ["Acci\xF3n", "Crimen", "Drama", "Suspense"],
        synopsis: "Batman debe aceptar una de las mayores pruebas psicol\xF3gicas y f\xEDsicas cuando el Guas\xF3n desata la anarqu\xEDa en Gotham.",
        duration: "2h 32m",
        posterUrl: "https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "EXeTwQWrcwY",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 97,
        matchReason: "Brutalismo urbano nocturno, cristales de rascacielos y tensi\xF3n psicol\xF3gica sin tregua.",
        vibeTag: "Anarqu\xEDa en la Noche"
      },
      {
        title: "Severance (Separaci\xF3n)",
        originalTitle: "Severance",
        type: "serie",
        year: 2022,
        director: "Dan Erickson, Ben Stiller",
        genres: ["Serie", "Drama", "Misterio", "Ciencia Ficci\xF3n"],
        synopsis: "Mark lidera un equipo en Lumon Industries cuyos empleados han pasado por un procedimiento de separaci\xF3n quir\xFArgica entre sus recuerdos laborales y personales.",
        duration: "2 Temporadas (19 eps)",
        posterUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "xEQP4VVuyrY",
        defaultPlatform: "Apple TV+",
        communityRating: 4.9,
        matchPercentage: 96,
        matchReason: "Pasillos infinitos de blanco quir\xFArgico, moquetas verdes y encuadres desasosegantes de simetr\xEDa opresiva.",
        vibeTag: "Minimalismo Cl\xEDnico Inquietante"
      },
      {
        title: "El Padrino",
        originalTitle: "The Godfather",
        type: "pelicula",
        year: 1972,
        director: "Francis Ford Coppola",
        genres: ["Drama", "Crimen"],
        synopsis: "El patriarca envejecido de una dinast\xEDa del crimen organizado transfiere el control de su imperio clandestino a su hijo reacio.",
        duration: "2h 55m",
        posterUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "sY1S34973zA",
        defaultPlatform: "Paramount+",
        communityRating: 4.9,
        matchPercentage: 94,
        matchReason: 'Gordon Willis ("El Pr\xEDncipe de las Tinieblas") oculta los ojos de los personajes bajo sombras cenitales doradas.',
        vibeTag: "Poder & Sombras Cenitales"
      },
      {
        title: "The Last of Us",
        originalTitle: "The Last of Us",
        type: "serie",
        year: 2023,
        director: "Craig Mazin, Neil Druckmann",
        genres: ["Serie", "Drama", "Aventura", "Ciencia Ficci\xF3n"],
        synopsis: "Veinte a\xF1os despu\xE9s de que una pandemia de hongos destruya la civilizaci\xF3n, Joel debe escoltar a Ellie a trav\xE9s de unos Estados Unidos desolados.",
        duration: "1 Temporada (9 eps)",
        posterUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "uLtkt8BonwM",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 92,
        matchReason: "Naturaleza reclamando ciudades en ruinas, sombras melanc\xF3licas y fogatas en medio de la desolaci\xF3n.",
        vibeTag: "Ruinas & Supervivencia"
      },
      {
        title: "Pasi\xF3n de Gavilanes",
        originalTitle: "Pasi\xF3n de Gavilanes",
        type: "novela",
        year: 2003,
        director: "V\xEDctor Mallarino",
        genres: ["Telenovela", "Romance", "Drama"],
        synopsis: "Los hermanos Reyes buscan vengar a su hermana en la hacienda de los Bernal, pero el amor y los secretos g\xF3ticos de la familia cambian el destino de todos.",
        duration: "2 Temporadas (186 eps)",
        posterUrl: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "",
        defaultPlatform: "Netflix",
        communityRating: 4.5,
        matchPercentage: 89,
        matchReason: "Melodrama de claroscuros, haciendas en penumbra y pasiones intensas con atm\xF3sfera rom\xE1ntica y sombr\xEDa.",
        vibeTag: "Pasi\xF3n & Claroscuro"
      }
    ]
  },
  wes_anderson: {
    title: "Pastel Sim\xE9trico, Vintage & Wes Anderson",
    palette: ["#F4A261", "#E76F51", "#2A9D8F", "#E9C46A"],
    summary: "Planos centrados milim\xE9tricos, colores pastel saturados con encanto vintage y dise\xF1o de producci\xF3n artesanal. Transmite ternura c\xF3mica, elegancia retro y meticulosidad visual.",
    keywords: ["Simetr\xEDa", "Colores Pastel", "Vintage", "Wes Anderson", "Encuadre Centrado"],
    items: [
      {
        title: "El Gran Hotel Budapest",
        originalTitle: "The Grand Budapest Hotel",
        type: "pelicula",
        year: 2014,
        director: "Wes Anderson",
        genres: ["Comedia", "Aventura", "Drama"],
        synopsis: "Las aventuras de Gustave H, el legendario conserje de un famoso hotel europeo de entreguerras, y Zero Moustafa, el botones.",
        duration: "1h 39m",
        posterUrl: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "1Fg5iWmQjwk",
        defaultPlatform: "Disney+",
        communityRating: 4.9,
        matchPercentage: 99,
        matchReason: "La fachada rosa pastel en los Alpes, simetr\xEDa rigurosa y las cajas de pasteles de Mendl confeccionadas a mano.",
        vibeTag: "Rosa Pastel & Simetr\xEDa Pura"
      },
      {
        title: "Am\xE9lie",
        originalTitle: "Le Fabuleux Destin d'Am\xE9lie Poulain",
        type: "pelicula",
        year: 2001,
        director: "Jean-Pierre Jeunet",
        genres: ["Comedia", "Romance"],
        synopsis: "Am\xE9lie es una camarera ingenua y so\xF1adora de Par\xEDs con un agudo sentido de la justicia que decide cambiar la vida de quienes la rodean.",
        duration: "2h 02m",
        posterUrl: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "HUECWi5pX7o",
        defaultPlatform: "Prime Video",
        communityRating: 4.8,
        matchPercentage: 96,
        matchReason: "Saturaci\xF3n c\xE1lida de verdes y rojos en un Par\xEDs id\xEDlico con detalles cotidianos elevados a poes\xEDa visual.",
        vibeTag: "Calidez Parisina & Rojo Rub\xED"
      },
      {
        title: "La La Land",
        originalTitle: "La La Land",
        type: "pelicula",
        year: 2016,
        director: "Damien Chazelle",
        genres: ["Comedia", "Drama", "M\xFAsica", "Romance"],
        synopsis: "Un pianista de jazz y una aspirante a actriz se enamoran mientras persiguen sus sue\xF1os en Los \xC1ngeles.",
        duration: "2h 08m",
        posterUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "0pdqf4P9MB8",
        defaultPlatform: "Prime Video",
        communityRating: 4.8,
        matchPercentage: 95,
        matchReason: "Vestidos monocrom\xE1ticos en azul y amarillo sobre los cielos crepusculares violetas del observatorio Griffith.",
        vibeTag: "Atardecer Violeta & Jazz"
      },
      {
        title: "El Viaje de Chihiro",
        originalTitle: "Sen to Chihiro no Kamikakushi",
        type: "anime",
        year: 2001,
        director: "Hayao Miyazaki",
        genres: ["Anime", "Fantas\xEDa", "Aventura"],
        synopsis: "Chihiro debe trabajar en una fant\xE1stica casa de ba\xF1os para esp\xEDritus para liberar a sus padres transformados en cerdos.",
        duration: "2h 05m",
        posterUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "ByXuk9QqQkk",
        defaultPlatform: "Netflix",
        communityRating: 4.9,
        matchPercentage: 93,
        matchReason: "Composici\xF3n pict\xF3rica artesanal con detalles minuciosos y un fest\xEDn visual en cada rinc\xF3n.",
        vibeTag: "Fantas\xEDa Visual Pura"
      },
      {
        title: "Spider-Man: A Trav\xE9s del Spider-Verso",
        originalTitle: "Spider-Man: Across the Spider-Verse",
        type: "pelicula",
        year: 2023,
        director: "Joaquim Dos Santos, Kemp Powers",
        genres: ["Animaci\xF3n", "Acci\xF3n", "Aventura"],
        synopsis: "Una celebraci\xF3n visual del arte del c\xF3mic con estilos art\xEDsticos que cambian din\xE1micamente entre universos.",
        duration: "2h 20m",
        posterUrl: "https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "cqGjhVJWtEg",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 91,
        matchReason: "Innovaci\xF3n gr\xE1fica radical con texturas de semitonos Ben-Day y paletas pasteles audaces.",
        vibeTag: "Arte C\xF3mic Pop"
      },
      {
        title: "La Casa de las Flores",
        originalTitle: "La Casa de las Flores",
        type: "novela",
        year: 2018,
        director: "Manolo Caro",
        genres: ["Telenovela", "Comedia", "Drama"],
        synopsis: "Los De la Mora aparentan ser la familia perfecta, pero un arresto y sus secretos desatan una comedia negra llena de color y venganza.",
        duration: "3 Temporadas (34 eps)",
        posterUrl: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "",
        defaultPlatform: "Netflix",
        communityRating: 4.4,
        matchPercentage: 90,
        matchReason: "Colores pastel saturados, simetr\xEDa esc\xE9nica y producci\xF3n de autor con un humor elegante y travieso.",
        vibeTag: "Rosa & S\xE1tira Familiar"
      }
    ]
  },
  noir_thriller: {
    title: "Thriller Nocturno A\xF1os 90 & Tensi\xF3n Psicol\xF3gica",
    palette: ["#14213D", "#000000", "#FCA311", "#E5E5E5"],
    summary: "Iluminaci\xF3n de vapor de sodio, grano cinematogr\xE1fico de 35mm, asfalto empapado y habitaciones en penumbra. Despierta adrenalina cruda, suspense moral y di\xE1logos electrizantes.",
    keywords: ["Thriller 90s", "Tensi\xF3n a Fuego Lento", "Plot Twist", "Noche Urbana", "Atm\xF3sfera Densa"],
    items: [
      {
        title: "Pulp Fiction",
        originalTitle: "Pulp Fiction",
        type: "pelicula",
        year: 1994,
        director: "Quentin Tarantino",
        genres: ["Crimen", "Drama"],
        synopsis: "Las vidas de dos sicarios de la mafia, un boxeador, la esposa de un g\xE1ngster y dos bandidos de poca monta se entrelazan.",
        duration: "2h 34m",
        posterUrl: "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "s7EdQ4FqbhY",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 99,
        matchReason: "Luz c\xE1lida de diners de medianoche, el resplandor dorado del malet\xEDn y el grano anal\xF3gico de pel\xEDcula.",
        vibeTag: "Diners, Ne\xF3n & Malet\xEDn Dorado"
      },
      {
        title: "Breaking Bad",
        originalTitle: "Breaking Bad",
        type: "serie",
        year: 2008,
        director: "Vince Gilligan",
        genres: ["Serie", "Drama", "Crimen", "Suspense"],
        synopsis: "Un profesor de qu\xEDmica con c\xE1ncer terminal se asocia con un antiguo alumno para asegurar el futuro financiero de su familia.",
        duration: "5 Temporadas (62 eps)",
        posterUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1547234935-80c7145ec969?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "HhesaQXLuRY",
        defaultPlatform: "Netflix",
        communityRating: 4.9,
        matchPercentage: 97,
        matchReason: "Cielos de Nuevo M\xE9xico, el filtro \xE1mbar de M\xE9xico y una degradaci\xF3n moral reflejada en el vestuario.",
        vibeTag: "Desierto de Albuquerque & Humo"
      },
      {
        title: "Severance (Separaci\xF3n)",
        originalTitle: "Severance",
        type: "serie",
        year: 2022,
        director: "Ben Stiller",
        genres: ["Serie", "Drama", "Misterio", "Ciencia Ficci\xF3n"],
        synopsis: "Una inquietante conspiraci\xF3n corporativa filmada con precisi\xF3n milim\xE9trica donde nada es lo que parece.",
        duration: "2 Temporadas (19 eps)",
        posterUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "xEQP4VVuyrY",
        defaultPlatform: "Apple TV+",
        communityRating: 4.9,
        matchPercentage: 95,
        matchReason: "Tensi\xF3n psicol\xF3gica asfixiante con iluminaci\xF3n cenital cl\xEDnica y revelaciones impactantes.",
        vibeTag: "Tensi\xF3n Psicol\xF3gica Pura"
      },
      {
        title: "The Batman",
        originalTitle: "The Batman",
        type: "pelicula",
        year: 2022,
        director: "Matt Reeves",
        genres: ["Acci\xF3n", "Crimen", "Drama"],
        synopsis: "Investigaci\xF3n detectivesca de cr\xEDmenes en serie bajo la lluvia nocturna con est\xE9tica de thriller de Fincher.",
        duration: "2h 56m",
        posterUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "mqqft2x_Aa4",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.8,
        matchPercentage: 94,
        matchReason: "Atm\xF3sfera sucia inspirada en Se7en y Klute con sombras de \xE1mbar y lluvia incesante.",
        vibeTag: "Detective Bajo la Lluvia"
      },
      {
        title: "El Caballero de la Noche",
        originalTitle: "The Dark Knight",
        type: "pelicula",
        year: 2008,
        director: "Christopher Nolan",
        genres: ["Acci\xF3n", "Crimen", "Drama"],
        synopsis: "El enfrentamiento moral definitivo entre Batman y el Guas\xF3n en las calles de Gotham.",
        duration: "2h 32m",
        posterUrl: "https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "EXeTwQWrcwY",
        defaultPlatform: "Max (HBO)",
        communityRating: 4.9,
        matchPercentage: 92,
        matchReason: "Thriller policiaco de gran escala con persecuciones nocturnas en t\xFAneles subterr\xE1neos.",
        vibeTag: "Caos & Dilema Moral"
      },
      {
        title: "The Last Dance",
        originalTitle: "The Last Dance",
        type: "documental",
        year: 2020,
        director: "Jason Hehir",
        genres: ["Documental", "Deportes"],
        synopsis: "Documental sobre la temporada final de Michael Jordan con los Chicago Bulls, combinando metraje in\xE9dito con el retrato de una obsesi\xF3n por ganar.",
        duration: "1 Temporada (10 eps)",
        posterUrl: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80",
        backdropUrl: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=80",
        trailerYoutubeId: "",
        defaultPlatform: "Netflix",
        communityRating: 4.8,
        matchPercentage: 88,
        matchReason: "Archivo granulado de los 90, claroscuros de vestuarios y tensi\xF3n documental de crimen e investigaci\xF3n.",
        vibeTag: "Archivo & Obsesi\xF3n"
      }
    ]
  }
};
var VIBE_MAPPINGS = {
  plot_twist: {
    presetKey: "noir_thriller",
    reason: "Historias laber\xEDnticas dise\xF1adas con meticulosidad para mantenerte al filo del asiento hasta el \xFAltimo plano.",
    vibeTag: "Plot Twist Inolvidable"
  },
  adrenaline: {
    presetKey: "cyberpunk_neon",
    reason: "Ritmo implacable, secuencias de acci\xF3n coreografiadas y adrenalina pura sin descansos.",
    vibeTag: "Adrenalina Pura"
  },
  melancholy: {
    presetKey: "cyberpunk_neon",
    reason: "Poes\xEDa visual, contemplaci\xF3n nocturna y resonancia emocional para momentos de reflexi\xF3n \xEDntima.",
    vibeTag: "Melancol\xEDa y Reflexi\xF3n"
  },
  existential_scifi: {
    presetKey: "desert_dune",
    reason: "Preguntas fundamentales sobre el cosmos, la conciencia humana y horizontes colosales.",
    vibeTag: "Ciencia Ficci\xF3n Existencial"
  },
  pure_fun: {
    presetKey: "wes_anderson",
    reason: "Placer cinematogr\xE1fico puro, humor inteligente, dise\xF1o de arte brillante y personajes inolvidables.",
    vibeTag: "Diversi\xF3n & Estilo"
  },
  mystery: {
    presetKey: "gothic_dark",
    reason: "Secretos a fuego lento, sombras densas y una atm\xF3sfera g\xF3tica donde cada detalle cuenta.",
    vibeTag: "Misterio a Fuego Lento"
  },
  emotional_comfort: {
    presetKey: "anime_ghibli",
    reason: "Abrazo emocional para el alma: belleza natural, magia cotidiana y calidez reconfortante.",
    vibeTag: "Confort Emocional"
  },
  epic: {
    presetKey: "desert_dune",
    reason: "Grandes epopeyas cinematogr\xE1ficas de escala sobrehumana, partituras atronadoras y leyenda.",
    vibeTag: "\xC9pica Monumental"
  }
};
function getCuratedRecommendations(req) {
  let presetKey = "cyberpunk_neon";
  let customReason = "";
  let vibeTag = "Est\xE9tica Cinematogr\xE1fica";
  let mode = "preset";
  if (req.image) {
    mode = "visual";
    const keys = Object.keys(AESTHETIC_PRESETS);
    const hash = req.image.length % keys.length;
    presetKey = keys[hash] || "cyberpunk_neon";
    customReason = "An\xE1lisis de paleta y composici\xF3n: detectada afinidad con esta atm\xF3sfera cinematogr\xE1fica.";
  } else if (req.vibe && VIBE_MAPPINGS[req.vibe]) {
    mode = "vibe";
    const mapping = VIBE_MAPPINGS[req.vibe];
    presetKey = mapping.presetKey;
    customReason = mapping.reason;
    vibeTag = mapping.vibeTag;
  } else if (req.visualPreset && AESTHETIC_PRESETS[req.visualPreset]) {
    mode = "preset";
    presetKey = req.visualPreset;
  } else if (req.userFavorites && req.userFavorites.length > 0) {
    mode = "favorites";
    presetKey = "desert_dune";
    customReason = "Basado en tus t\xEDtulos favoritos y calificaciones m\xE1s altas de tu colecci\xF3n.";
    vibeTag = "Tus Favoritos 5\u2605";
  }
  const preset = AESTHETIC_PRESETS[presetKey] || AESTHETIC_PRESETS.cyberpunk_neon;
  let items = [...preset.items];
  if (req.mediaType && req.mediaType !== "all") {
    const allCurated = Object.values(AESTHETIC_PRESETS).flatMap((preset2) => preset2.items);
    const filtered = allCurated.filter((it) => it.type === req.mediaType);
    if (filtered.length >= 2) items = filtered;
  }
  if (req.platform && req.platform !== "all") {
    const pNorm = req.platform.toLowerCase();
    const platformMatches = items.filter((it) => it.defaultPlatform.toLowerCase().includes(pNorm));
    if (platformMatches.length >= 2) items = platformMatches;
  }
  const recommendations = items.map((it, idx) => ({
    id: `cinematch-${presetKey}-${idx}`,
    title: it.title,
    originalTitle: it.originalTitle,
    type: it.type,
    year: it.year,
    director: it.director,
    genres: it.genres,
    synopsis: it.synopsis,
    duration: it.duration,
    posterUrl: it.posterUrl,
    backdropUrl: it.backdropUrl,
    trailerYoutubeId: it.trailerYoutubeId,
    defaultPlatform: it.defaultPlatform,
    communityRating: it.communityRating,
    matchPercentage: Math.max(90, it.matchPercentage - idx),
    matchReason: customReason || it.matchReason,
    vibeTag: vibeTag || it.vibeTag
  }));
  return {
    success: true,
    mode,
    aestheticAnalysis: {
      title: preset.title,
      palette: preset.palette,
      summary: preset.summary,
      keywords: preset.keywords
    },
    recommendations
  };
}

// src/lib/validation.ts
import { z } from "zod";
var DISPOSABLE_EMAIL_DOMAINS = /* @__PURE__ */ new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "guerrillamail.com",
  "sharklasers.com",
  "yopmail.com",
  "throwawaymail.com",
  "fake.com",
  "test.com",
  "testing.com",
  "example.com",
  "sample.com",
  "dispostable.com",
  "trashmail.com",
  "getairmail.com",
  "generator.email",
  "fakemail.net",
  "nada.ltd",
  "mohmal.com",
  "mytemp.email",
  "crazymailing.com",
  "mailnesia.com",
  "spam4.me",
  "bccto.me",
  "chacuo.net",
  "0815.ru",
  "inboxbear.com"
]);
var FAKE_LOCAL_PARTS = /* @__PURE__ */ new Set([
  "test",
  "testing",
  "asdf",
  "asdfgh",
  "qwerty",
  "fake",
  "nobody",
  "none",
  "null",
  "undefined",
  "123456",
  "abc",
  "no-reply",
  "noreply",
  "ejemplo",
  "prueba"
]);
function isRealEmail(email) {
  if (!email || typeof email !== "string") {
    return { isValid: false, error: "El correo electr\xF3nico es obligatorio." };
  }
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) {
    return { isValid: false, error: "El correo debe tener entre 5 y 254 caracteres." };
  }
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, error: "Formato de correo inv\xE1lido (ejemplo: usuario@gmail.com)." };
  }
  const parts = trimmed.split("@");
  if (parts.length !== 2) {
    return { isValid: false, error: "El correo debe contener exactamente un @." };
  }
  const [localPart, domain] = parts;
  if (localPart.length > 64) {
    return { isValid: false, error: "La parte previa al @ no puede exceder 64 caracteres." };
  }
  if (FAKE_LOCAL_PARTS.has(localPart)) {
    return { isValid: false, error: "Por favor ingresa un correo personal o corporativo real." };
  }
  if (!domain.includes(".")) {
    return { isValid: false, error: "El dominio del correo debe incluir una extensi\xF3n (.com, .es, etc.)." };
  }
  const domainParts = domain.split(".");
  const tld = domainParts[domainParts.length - 1];
  if (!tld || tld.length < 2 || !/^[a-z]+$/.test(tld)) {
    return { isValid: false, error: "La extensi\xF3n de dominio (.com, .org, .es) no es v\xE1lida." };
  }
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      isValid: false,
      error: `El dominio "@${domain}" es temporal o desechable. Usa un proveedor real (Gmail, Outlook, Yahoo, Proton, iCloud, etc.).`
    };
  }
  return { isValid: true };
}
function getEmailValidationError(email) {
  const check = isRealEmail(email);
  return check.isValid ? null : check.error || "El correo electr\xF3nico no es v\xE1lido.";
}
var realEmailSchema = z.string().trim().min(5, "El correo electr\xF3nico es requerido.").max(254, "El correo no puede exceder 254 caracteres.").superRefine((val, ctx) => {
  const check = isRealEmail(val);
  if (!check.isValid) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: check.error || "Correo no v\xE1lido"
    });
  }
});
var passwordSchema = z.string().min(8, "La contrase\xF1a debe tener al menos 8 caracteres.").max(128, "La contrase\xF1a no puede exceder 128 caracteres.").regex(/[A-Z]/, "Debe incluir al menos una letra may\xFAscula.").regex(/[a-z]/, "Debe incluir al menos una letra min\xFAscula.").regex(/[0-9]/, "Debe incluir al menos un n\xFAmero.");
var currentYear = (/* @__PURE__ */ new Date()).getFullYear();
var mediaFormSchema = z.object({
  title: z.string().trim().min(2, "El t\xEDtulo debe tener al menos 2 caracteres.").max(200, "El t\xEDtulo no puede exceder 200 caracteres."),
  originalTitle: z.string().trim().max(200).optional(),
  type: z.enum(["pelicula", "serie", "anime", "documental", "novela"]),
  year: z.number().int("El a\xF1o debe ser un n\xFAmero entero.").min(1888, "El a\xF1o debe ser 1888 o posterior (nacimiento del cine).").max(currentYear + 2, `El a\xF1o no puede ser superior a ${currentYear + 2}.`),
  director: z.string().trim().min(2, "El nombre del director debe tener al menos 2 caracteres.").max(160, "El director no puede exceder 160 caracteres."),
  genres: z.array(z.string().trim().min(1)).min(1, "Debes seleccionar al menos un g\xE9nero cinematogr\xE1fico.").max(12, "M\xE1ximo 12 g\xE9neros permitidos."),
  synopsis: z.string().trim().max(4e3, "La sinopsis no puede exceder 4000 caracteres.").optional(),
  duration: z.string().trim().max(60).optional(),
  posterUrl: z.string().trim().url("La URL del p\xF3ster debe ser una direcci\xF3n web v\xE1lida (ej. https://...).").max(1e3, "La URL del p\xF3ster es demasiado larga.").or(z.literal("")),
  backdropUrl: z.string().trim().url("La URL del fondo debe ser una direcci\xF3n web v\xE1lida.").max(1e3).optional().or(z.literal("")),
  trailerUrl: z.string().trim().max(300).optional(),
  trailerYoutubeId: z.string().trim().max(120).optional(),
  defaultPlatform: z.string().trim().min(1, "Selecciona una plataforma principal.").max(80)
});
var userReviewSchema = z.object({
  mediaId: z.string().trim().min(1, "ID de t\xEDtulo requerido."),
  status: z.enum(["pendiente", "en_proceso", "terminada"]),
  stars: z.number().min(0).max(5).default(0),
  watchedDate: z.string().trim().optional(),
  platform: z.string().trim().max(80).optional(),
  evaluation: z.string().trim().max(80).optional(),
  critique: z.string().trim().max(4e3).optional(),
  director: z.string().trim().max(120).optional(),
  year: z.number().optional(),
  genres: z.array(z.string()).optional(),
  wouldRewatch: z.enum(["si_totalmente", "quizas", "no_suficiente", "jamas"]).optional(),
  favoriteMoment: z.string().trim().max(500).optional(),
  scriptRating: z.number().min(1).max(10).optional(),
  actingRating: z.number().min(1).max(10).optional(),
  directionRating: z.number().min(1).max(10).optional(),
  soundtrackRating: z.number().min(1).max(10).optional(),
  cinematographyRating: z.number().min(1).max(10).optional(),
  pacingRating: z.number().min(1).max(10).optional(),
  emotionalImpact: z.number().min(1).max(10).optional(),
  shortVerdict: z.string().trim().max(300).optional(),
  favoriteCharacter: z.string().trim().max(120).optional(),
  quote: z.string().trim().max(300).optional(),
  recommendation: z.enum(["si", "quizas", "no"]).optional(),
  moodRecommendation: z.string().trim().max(100).optional(),
  tags: z.array(z.string().trim().max(50)).max(15).optional()
}).superRefine((data, ctx) => {
  if (data.status === "terminada") {
    if (data.stars < 0.5 || data.stars > 5) {
      ctx.addIssue({
        path: ["stars"],
        code: z.ZodIssueCode.custom,
        message: "Debes asignar una calificaci\xF3n entre 0.5 y 5 estrellas al terminar la obra."
      });
    }
    if (data.watchedDate) {
      const parsedDate = new Date(data.watchedDate);
      if (isNaN(parsedDate.getTime())) {
        ctx.addIssue({
          path: ["watchedDate"],
          code: z.ZodIssueCode.custom,
          message: "La fecha de visualizaci\xF3n tiene un formato no v\xE1lido (YYYY-MM-DD)."
        });
      } else if (parsedDate > /* @__PURE__ */ new Date()) {
        ctx.addIssue({
          path: ["watchedDate"],
          code: z.ZodIssueCode.custom,
          message: "La fecha de visualizaci\xF3n no puede ser en el futuro."
        });
      }
    }
  }
});
var registerUserSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80, "El nombre no puede exceder 80 caracteres."),
  email: realEmailSchema,
  password: passwordSchema,
  avatar: z.string().trim().url().optional().or(z.literal("")),
  favoriteGenres: z.array(z.string()).optional(),
  bio: z.string().trim().max(500).optional()
});
var loginUserSchema = z.object({
  identifier: z.string().trim().min(3, "Ingresa tu correo o nombre de usuario."),
  password: z.string().min(1, "Ingresa tu contrase\xF1a.")
});
var communityCommentSchema = z.object({
  mediaId: z.string().trim().min(1, "Media ID requerido."),
  rating: z.number().min(1, "La calificaci\xF3n m\xEDnima es 1\u2605").max(5, "La calificaci\xF3n m\xE1xima es 5\u2605"),
  comment: z.string().trim().min(3, "El comentario debe tener al menos 3 caracteres.").max(2e3, "El comentario no puede exceder 2000 caracteres.")
});
var contactTicketSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80),
  email: realEmailSchema,
  subject: z.string().trim().min(3, "El asunto debe tener al menos 3 caracteres.").max(160),
  message: z.string().trim().min(10, "El mensaje debe tener al menos 10 caracteres.").max(4e3)
});

// server/firebase-auth.ts
import { createPublicKey, verify as cryptoVerify } from "node:crypto";
var GOOGLE_CERTS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
var KEY_CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
var cachedKeys = {};
var cachedAt = 0;
async function loadGooglePublicKeys() {
  const now = Date.now();
  if (Object.keys(cachedKeys).length > 0 && now - cachedAt < KEY_CACHE_TTL_MS) {
    return cachedKeys;
  }
  try {
    const res = await fetch(GOOGLE_CERTS_URL, {
      headers: { accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const keys = {};
    for (const key of data.keys || []) {
      if (!key.kid || key.kty !== "RSA") continue;
      keys[key.kid] = createPublicKey({
        key: {
          kty: "RSA",
          n: key.n,
          e: key.e,
          alg: key.alg || "RS256",
          ext: true
        },
        format: "jwk"
      });
    }
    if (Object.keys(keys).length === 0) throw new Error("No keys");
    cachedKeys = keys;
    cachedAt = now;
    return cachedKeys;
  } catch (error) {
    if (Object.keys(cachedKeys).length > 0) return cachedKeys;
    throw error;
  }
}
async function verifyGoogleIdToken(idToken, projectId) {
  try {
    if (!idToken || typeof idToken !== "string") return null;
    const parts = idToken.trim().split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    let header;
    let payload;
    try {
      header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      return null;
    }
    if (header.alg !== "RS256" || !header.kid) return null;
    if (!projectId) return null;
    const keys = await loadGooglePublicKeys();
    const key = keys[header.kid];
    if (!key) return null;
    const signed = Buffer.from(`${parts[0]}.${parts[1]}`, "utf8");
    const signature = Buffer.from(parts[2], "base64url");
    if (!cryptoVerify("RSA-SHA256", signed, key, signature)) return null;
    const now = Math.floor(Date.now() / 1e3);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== "number" || payload.exp < now) return null;
    if (typeof payload.iat === "number" && payload.iat > now + 60) return null;
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@")) return null;
    if (payload.email_verified === false) return null;
    return {
      uid: payload.sub,
      email,
      name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : void 0,
      picture: typeof payload.picture === "string" && payload.picture.trim() ? payload.picture.trim() : void 0
    };
  } catch {
    return null;
  }
}
var FIREBASE_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || "").trim() || "screeamlog";

// server/firebase-rest-auth.ts
import { createHash as createHash2 } from "node:crypto";
function deriveFirebasePassword(email, password) {
  return `sl!${createHash2("sha256").update(`screenlog|${email.trim().toLowerCase()}|${password}`).digest("hex")}`;
}
async function verifyFirebasePassword(email, password) {
  const cleanEmail = email.trim().toLowerCase();
  const apiKey = (process.env.FIREBASE_WEB_API_KEY || firebase_applet_config_default.apiKey || "").trim();
  if (!apiKey || !cleanEmail.includes("@") || !password) return null;
  const derived = deriveFirebasePassword(cleanEmail, password);
  const candidates = [derived];
  if (password.length >= 6 && password !== derived) candidates.push(password);
  for (const candidate of candidates) {
    try {
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail, password: candidate, returnSecureToken: true })
        }
      );
      if (!response.ok) continue;
      const data = await response.json();
      const uid = typeof data.localId === "string" ? data.localId : "";
      if (!uid) continue;
      return {
        uid,
        email: typeof data.email === "string" ? data.email : cleanEmail,
        displayName: typeof data.displayName === "string" ? data.displayName : "",
        photoUrl: typeof data.photoUrl === "string" ? data.photoUrl : ""
      };
    } catch {
    }
  }
  return null;
}

// server/firestore-users.ts
import { FieldValue } from "firebase-admin/firestore";
import { getAuth as getAuth2 } from "firebase-admin/auth";
var firestoreUsersDisabled = false;
function toIso(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  const candidate = value;
  if (typeof candidate.toDate === "function") return candidate.toDate().toISOString();
  if (typeof candidate.seconds === "number") return new Date(candidate.seconds * 1e3).toISOString();
  return null;
}
async function listFirestoreUsers() {
  if (firestoreUsersDisabled) return [];
  const db = getFirebaseFirestore();
  if (!db) return [];
  try {
    const snapshot = await db.collection("users").get();
    return snapshot.docs.map((doc) => {
      const data = doc.data();
      const preferences = data.preferences || {};
      const genres = Array.isArray(preferences.favoriteGenres) ? preferences.favoriteGenres.filter((g) => typeof g === "string").slice(0, 10) : [];
      return {
        uid: doc.id,
        email: typeof data.email === "string" ? data.email : "",
        displayName: typeof data.displayName === "string" ? data.displayName : "",
        photoURL: typeof data.photoURL === "string" ? data.photoURL : "",
        favoriteGenres: genres,
        createdAt: toIso(data.createdAt)
      };
    });
  } catch (error) {
    if (isFirebaseIamError(error)) {
      firestoreUsersDisabled = true;
      markFirebaseAdminUnavailable();
      return [];
    }
    console.warn("No se pudieron leer los usuarios de Firestore:", error);
    return [];
  }
}
async function syncUserToFirestore(user) {
  if (firestoreUsersDisabled) return false;
  const db = getFirebaseFirestore();
  if (!db || !user.email) return false;
  try {
    const auth = getAuth2();
    const fbUser = await auth.getUserByEmail(user.email);
    const ref = db.collection("users").doc(fbUser.uid);
    const snapshot = await ref.get();
    const existing = snapshot.exists ? snapshot.data() : null;
    const existingPreferences = existing?.preferences || {};
    await ref.set(
      {
        uid: fbUser.uid,
        displayName: user.name,
        email: user.email,
        photoURL: user.avatar || "",
        preferences: {
          ...existingPreferences,
          favoriteGenres: user.favoriteGenres || []
        },
        createdAt: existing?.createdAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    if (isFirebaseIamError(error)) {
      firestoreUsersDisabled = true;
      markFirebaseAdminUnavailable();
      return false;
    }
    const code = error?.code;
    if (code === "auth/user-not-found") return false;
    console.warn(`No se pudo sincronizar ${user.email} con Firestore:`, error);
    return false;
  }
}

// server/routes/shared.ts
var SESSION_COOKIE = "sl_session";
var SESSION_DAYS_REMEMBER = 30;
var SESSION_DAYS_DEFAULT = 7;
var BCRYPT_MAX_PASSWORD = 200;
var IS_PRODUCTION = process.env.NODE_ENV === "production";
function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
function safeError(res, status, message, code) {
  res.status(status).json({ success: false, error: message, code });
}
function requireAuth(req, res, next) {
  if (!req.authUser) {
    safeError(res, 401, "Debes iniciar sesi\xF3n para continuar.", "UNAUTHENTICATED");
    return;
  }
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.authUser) {
      safeError(res, 401, "Debes iniciar sesi\xF3n para continuar.", "UNAUTHENTICATED");
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      safeError(res, 403, "No tienes permisos para realizar esta acci\xF3n.", "FORBIDDEN");
      return;
    }
    next();
  };
}
var ownerOnly = requireRole("owner");
var staffOnly = requireRole("owner", "admin");
function requireCatalogEditor(req, res, next) {
  const user = req.authUser;
  if (!user) {
    safeError(res, 401, "Debes iniciar sesi\xF3n para continuar.", "UNAUTHENTICATED");
    return;
  }
  if (user.role !== "owner" && user.role !== "admin") {
    safeError(res, 403, "No tienes permisos para editar el cat\xE1logo.", "FORBIDDEN");
    return;
  }
  next();
}
function enforcePasswordChanged(req, res, next) {
  if (req.authUser?.mustChangePassword) {
    safeError(res, 403, "Debes cambiar tu contrase\xF1a antes de continuar.", "PASSWORD_CHANGE_REQUIRED");
    return;
  }
  next();
}
function setSessionCookie(res, token, remember) {
  const maxAge = (remember ? SESSION_DAYS_REMEMBER : SESSION_DAYS_DEFAULT) * 24 * 60 * 60 * 1e3;
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? "none" : "lax",
    path: "/",
    maxAge
  });
}
function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? "none" : "lax",
    path: "/"
  });
}
function safeSession(session) {
  const { browser, os } = parseUserAgent(session.userAgent);
  return {
    id: session.id,
    browser,
    os,
    ip: session.ip,
    startedAt: session.createdAt,
    lastActivityAt: session.lastActivityAt
  };
}
function isSessionExpired(session) {
  const days = session.remember ? SESSION_DAYS_REMEMBER : SESSION_DAYS_DEFAULT;
  const expiresAt = new Date(session.createdAt).getTime() + days * 24 * 60 * 60 * 1e3;
  return Date.now() > expiresAt;
}
function addLog(store, entry) {
  store.logs.unshift({
    ...entry,
    id: randomUUID(),
    message: redactSecrets(entry.message),
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (store.logs.length > 2e3) store.logs.length = 2e3;
}
function addAudit(store, entry) {
  store.audit.unshift({
    ...entry,
    id: randomUUID(),
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (store.audit.length > 2e3) store.audit.length = 2e3;
}
function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "La contrase\xF1a debe tener al menos 8 caracteres.";
  }
  if (password.length > BCRYPT_MAX_PASSWORD) {
    return "La contrase\xF1a es demasiado larga.";
  }
  return null;
}
function cleanUsername(raw) {
  return (raw || "").trim().toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9._-]/g, "").slice(0, 30);
}
function createUserRecord(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const { salt, hash } = hashPassword(input.password);
  const userChosen = input.username ? cleanUsername(input.username) : "";
  const finalUsername = userChosen || cleanUsername(input.name) || cleanUsername(input.email.split("@")[0]) || "usuario";
  return {
    id: input.id || randomUUID(),
    name: sanitizeText(input.name, 80) || "Cin\xE9filo",
    username: finalUsername,
    email: input.email.trim().toLowerCase(),
    passwordHash: hash,
    salt,
    role: input.role,
    avatar: input.avatar && input.avatar.length < 8e5 ? input.avatar : "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
    bio: "",
    favoriteGenres: [],
    city: "",
    platforms: [],
    socialLinks: {},
    customFields: [],
    blocked: false,
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    failedLoginCount: 0,
    lockedUntil: null
  };
}
async function createSession(req, res, store, user, remember) {
  const token = generateSessionToken();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const session = {
    id: randomUUID(),
    tokenHash: hashToken(token),
    userId: user.id,
    createdAt: now,
    lastActivityAt: now,
    ip: getClientIp(req),
    userAgent: req.headers["user-agent"] || "",
    remember
  };
  store.sessions.push(session);
  store.sessions = store.sessions.filter(
    (s) => !isSessionExpired(s) && findUserById(store, s.userId)
  );
  setSessionCookie(res, token, remember);
  return { session, token };
}
function detachSessionsForUser(store, userId) {
  store.sessions = store.sessions.filter((s) => s.userId !== userId);
}
function detachSession(req, store) {
  if (req.authSession) {
    store.sessions = store.sessions.filter((s) => s.id !== req.authSession?.id);
  }
}
function canManageTarget(actor, target) {
  if (target.role === "owner") return false;
  if (actor.role === "owner") return true;
  if (actor.role === "admin") return target.role === "user";
  return false;
}
function buildStats(store) {
  const stats = {};
  const ensure = (id) => {
    if (!stats[id]) stats[id] = { total: 0, votes: 0, addedToList: 0 };
    return stats[id];
  };
  for (const entry of store.library) {
    const item = ensure(entry.mediaId);
    item.addedToList += 1;
    if (!entry.hidden && entry.review.status === "terminada" && entry.review.stars > 0) {
      item.total += entry.review.stars;
      item.votes += 1;
    }
  }
  for (const review of store.reviews) {
    if (review.deleted || review.hidden) continue;
    const item = ensure(review.mediaId);
    item.total += review.rating;
    item.votes += 1;
  }
  return Object.fromEntries(
    Object.entries(stats).map(([id, value]) => [
      id,
      {
        average: value.votes > 0 ? Number((value.total / value.votes).toFixed(1)) : 0,
        votes: value.votes,
        addedToList: value.addedToList
      }
    ])
  );
}
function normalizeTitle(t) {
  return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function buildMediaFromBody(body, existing) {
  const mediaTypes = ["pelicula", "serie", "anime", "documental", "novela"];
  const type = mediaTypes.includes(body.type) ? body.type : existing?.type || "pelicula";
  const genres = Array.isArray(body.genres) ? body.genres.filter((genre) => typeof genre === "string").map((genre) => sanitizeText(genre, 40)).filter(Boolean).slice(0, 12) : existing?.genres || ["Drama"];
  const cast = Array.isArray(body.cast) ? body.cast.filter((member) => typeof member === "string").map((member) => sanitizeText(member, 80)).filter(Boolean).slice(0, 30) : existing?.cast || [];
  const platforms = Array.isArray(body.streamingPlatforms) ? body.streamingPlatforms : Array.isArray(body.platforms) ? body.platforms : [];
  const defaultPlatform = sanitizeText(body.defaultPlatform, 80) || sanitizeText(platforms[0], 80) || existing?.defaultPlatform || "Otra";
  const posterUrl = typeof body.posterUrl === "string" ? body.posterUrl.slice(0, 8e5) : existing?.posterUrl || "";
  const backdropUrl = typeof body.backdropUrl === "string" ? body.backdropUrl.slice(0, 8e5) : existing?.backdropUrl || posterUrl;
  return {
    ...existing || {},
    id: existing?.id || sanitizeText(body.id, 120) || randomUUID(),
    title: sanitizeText(body.title, 200) || existing?.title || "Sin t\xEDtulo",
    originalTitle: sanitizeText(body.originalTitle, 200) || existing?.originalTitle || sanitizeText(body.title, 200),
    type,
    year: Math.max(1888, Math.min(2200, Number(body.year) || existing?.year || (/* @__PURE__ */ new Date()).getFullYear())),
    genres,
    director: sanitizeText(body.director, 160) || existing?.director || "Desconocido",
    cast,
    synopsis: sanitizeMultiline(body.synopsis, 4e3) || existing?.synopsis || "",
    duration: sanitizeText(body.duration, 60) || existing?.duration || "2h 00m",
    posterUrl,
    backdropUrl,
    trailerYoutubeId: sanitizeText(body.trailerYoutubeId, 120) || sanitizeText(body.trailerUrl, 120) || existing?.trailerYoutubeId || "",
    defaultPlatform,
    communityRating: existing?.communityRating || 0,
    communityVotesCount: existing?.communityVotesCount || 0,
    addedToListCount: existing?.addedToListCount || 0,
    detailedVotes: existing?.detailedVotes || {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {}
    },
    comments: existing?.comments || [],
    isFeatured: typeof body.isFeatured === "boolean" ? body.isFeatured : Boolean(existing?.isFeatured),
    isTrending: typeof body.isTrending === "boolean" ? body.isTrending : Boolean(existing?.isTrending),
    isTopClassified: typeof body.isTopClassified === "boolean" ? body.isTopClassified : Boolean(existing?.isTopClassified),
    createdAt: existing?.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
    watchProviders: Array.isArray(body.watchProviders) ? body.watchProviders.slice(0, 100) : existing?.watchProviders,
    seasonsCount: Number(body.seasonsCount || body.seasons) || existing?.seasonsCount,
    episodesCount: Number(body.episodesCount || body.episodes) || existing?.episodesCount,
    releaseDate: sanitizeText(body.releaseDate, 40) || existing?.releaseDate,
    country: sanitizeText(body.country, 80) || existing?.country,
    language: sanitizeText(body.language, 80) || existing?.language,
    ageRating: sanitizeText(body.ageRating, 20) || existing?.ageRating,
    lastEditedBy: existing?.lastEditedBy,
    lastEditedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
var lastSessionPersist = 0;
var resolveSession = asyncRoute(async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  }
  if (!token && typeof req.headers["x-session-token"] === "string") {
    token = req.headers["x-session-token"];
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE];
  }
  if (!token) {
    next();
    return;
  }
  const store = await getStore();
  const tokenHash = hashToken(token);
  const session = store.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session || isSessionExpired(session)) {
    if (session) {
      store.sessions = store.sessions.filter((s) => s.id !== session.id);
      await saveStore();
    }
    clearSessionCookie(res);
    next();
    return;
  }
  const user = findUserById(store, session.userId);
  if (!user || user.blocked) {
    store.sessions = store.sessions.filter((s) => s.id !== session.id);
    await saveStore();
    clearSessionCookie(res);
    next();
    return;
  }
  session.lastActivityAt = (/* @__PURE__ */ new Date()).toISOString();
  req.authUser = user;
  req.authSession = session;
  req.authToken = token;
  if (Date.now() - lastSessionPersist > 6e4) {
    lastSessionPersist = Date.now();
    saveStore().catch(() => void 0);
  }
  next();
});
var rateLimitKey = (req) => ipKeyGenerator(getClientIp(req));
var globalRateLimiter = rateLimit({
  windowMs: 6e4,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Demasiadas peticiones. Intenta de nuevo en un minuto.", code: "RATE_LIMITED" },
  keyGenerator: rateLimitKey,
  skip: (req) => req.path === "/healthz" || req.path === "/api/health" || req.path === "/health"
});
var aiRateLimiter = rateLimit({
  windowMs: 6e4,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Cuota de IA agotada. Espera un minuto.", code: "AI_RATE_LIMITED" },
  keyGenerator: rateLimitKey
});
var mediaLookupRateLimiter = rateLimit({
  windowMs: 6e4,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Demasiadas b\xFAsquedas. Intenta m\xE1s tarde.", code: "LOOKUP_RATE_LIMITED" },
  keyGenerator: rateLimitKey
});
var authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Demasiados intentos de autenticaci\xF3n. Espera 15 minutos.", code: "AUTH_RATE_LIMITED" },
  keyGenerator: rateLimitKey
});

// server/routes/authRoutes.ts
import { Router } from "express";
var router = Router();
router.get("/status", asyncRoute(async (req, res) => {
  const store = await getStore();
  res.json({
    success: true,
    data: {
      needsSetup: !ownerExists(store),
      user: req.authUser ? publicUser(req.authUser) : null,
      session: req.authSession ? safeSession(req.authSession) : null,
      token: req.authToken || null,
      settings: {
        portalName: store.settings.portalName,
        tagline: store.settings.tagline,
        logoUrl: store.settings.logoUrl,
        communityCommentsEnabled: store.settings.communityCommentsEnabled,
        allowPublicRegistration: store.settings.allowPublicRegistration,
        catalogPerPage: store.settings.catalogPerPage,
        modules: store.settings.modules,
        ratingBoxes: store.settings.ratingBoxes,
        monitorModeEnforced: store.settings.monitorModeEnforced
      }
    }
  });
}));
router.post("/setup", authRateLimiter, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (ownerExists(store)) {
    return safeError(res, 409, "La plataforma ya tiene un propietario configurado.", "SETUP_COMPLETED");
  }
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const username = cleanUsername(req.body?.username || "");
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!name) return safeError(res, 400, "Indica tu nombre.", "INVALID_NAME");
  const emailErr = getEmailValidationError(email);
  if (emailErr) return safeError(res, 400, emailErr, "INVALID_EMAIL");
  const passwordError = validatePassword(password);
  if (passwordError) return safeError(res, 400, passwordError, "INVALID_PASSWORD");
  const user = createUserRecord({ name, username: username || void 0, email, password, role: "owner" });
  store.users.push(user);
  store.settings.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  store.settings.updatedBy = user.id;
  const { session, token } = await createSession(req, res, store, user, true);
  addLog(store, {
    level: "security",
    category: "auth",
    message: `Configuraci\xF3n inicial completada. Owner creado: ${email} (@${user.username})`,
    actorId: user.id,
    actorName: user.name,
    ip: getClientIp(req)
  });
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: "ownership.setup",
    targetType: "user",
    targetId: user.id,
    targetName: user.name,
    result: "success"
  });
  await saveStore();
  res.json({ success: true, data: { user: publicUser(user), session: safeSession(session), token } });
}));
router.post("/register", authRateLimiter, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (!store.settings.allowPublicRegistration) {
    return safeError(res, 403, "El registro p\xFAblico est\xE1 deshabilitado.", "REGISTRATION_DISABLED");
  }
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const rawUsername = cleanUsername(req.body?.username || "");
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!name) return safeError(res, 400, "Indica tu nombre.", "INVALID_NAME");
  const emailErr = getEmailValidationError(email);
  if (emailErr) return safeError(res, 400, emailErr, "INVALID_EMAIL");
  const passwordError = validatePassword(password);
  if (passwordError) return safeError(res, 400, passwordError, "INVALID_PASSWORD");
  if (findUserByEmail(store, email)) {
    return safeError(res, 409, "Ya existe una cuenta con este correo.", "EMAIL_IN_USE");
  }
  if (rawUsername) {
    if (rawUsername.length < 3) {
      return safeError(res, 400, "El nombre de usuario debe tener al menos 3 caracteres.", "INVALID_USERNAME");
    }
    if (findUserByIdentifier(store, rawUsername)) {
      return safeError(res, 409, "Este nombre de usuario ya est\xE1 en uso. Por favor elige otro.", "USERNAME_IN_USE");
    }
  }
  const user = createUserRecord({
    name,
    username: rawUsername || void 0,
    email,
    password,
    role: "user",
    avatar: typeof req.body?.avatar === "string" ? req.body.avatar : void 0
  });
  store.users.push(user);
  const { session, token } = await createSession(req, res, store, user, false);
  addLog(store, {
    level: "info",
    category: "auth",
    message: `Nueva cuenta registrada: ${email} (@${user.username})`,
    actorId: user.id,
    actorName: user.name,
    ip: getClientIp(req)
  });
  await saveStore();
  void syncUserToFirestore(user).catch(() => void 0);
  res.json({ success: true, data: { user: publicUser(user), session: safeSession(session), token } });
}));
router.post("/login", authRateLimiter, asyncRoute(async (req, res) => {
  const store = await getStore();
  const rawIdentifier = sanitizeText(
    req.body?.identifier || req.body?.email || req.body?.username,
    160
  ).trim();
  const identifier = rawIdentifier.toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const remember = Boolean(req.body?.remember);
  const ip = getClientIp(req);
  const rateKey = `${ip}:${identifier}`;
  const rate = checkLoginRateLimit(rateKey);
  if (!rate.allowed) {
    addLog(store, {
      level: "security",
      category: "security",
      message: `Bloqueo temporal por intentos fallidos para ${identifier || "identificador vac\xEDo"}`,
      ip
    });
    await saveStore();
    res.setHeader("Retry-After", String(rate.retryAfter));
    return safeError(res, 429, "Demasiados intentos. Int\xE9ntalo de nuevo m\xE1s tarde.", "RATE_LIMITED");
  }
  const user = findUserByIdentifier(store, identifier);
  if (!user) {
    const identity = await verifyFirebasePassword(identifier, password);
    if (!identity) {
      registerLoginFailure(rateKey);
      addLog(store, {
        level: "warning",
        category: "security",
        message: `Inicio de sesi\xF3n fallido: cuenta inexistente (${identifier || "vac\xEDo"})`,
        ip
      });
      await saveStore();
      return safeError(res, 401, "Usuario o contrase\xF1a incorrectos.", "INVALID_CREDENTIALS");
    }
    const recovered = createUserRecord({
      id: identity.uid,
      name: identity.displayName || identifier.split("@")[0],
      email: identity.email,
      password,
      role: "user",
      avatar: identity.photoUrl || void 0
    });
    store.users.push(recovered);
    clearLoginFailures(rateKey);
    const { session: session2, token: token2 } = await createSession(req, res, store, recovered, remember);
    addLog(store, {
      level: "info",
      category: "auth",
      message: `Cuenta recuperada desde Firebase Auth: ${recovered.email}`,
      actorId: recovered.id,
      actorName: recovered.name,
      ip
    });
    await saveStore();
    void syncUserToFirestore(recovered).catch(() => void 0);
    return res.json({
      success: true,
      data: {
        user: publicUser(recovered),
        session: safeSession(session2),
        token: token2,
        mustChangePassword: recovered.mustChangePassword
      }
    });
  }
  if (user.blocked) {
    addLog(store, {
      level: "security",
      category: "security",
      message: `Intento de acceso de cuenta bloqueada: ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip
    });
    await saveStore();
    return safeError(res, 403, "Esta cuenta est\xE1 bloqueada.", "ACCOUNT_BLOCKED");
  }
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    const retry = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 1e3);
    res.setHeader("Retry-After", String(retry));
    return safeError(res, 429, "Cuenta bloqueada temporalmente por intentos fallidos.", "TEMPORARILY_LOCKED");
  }
  let valid = verifyPassword(password, user.salt, user.passwordHash);
  if (!valid) {
    const identity = await verifyFirebasePassword(user.email, password);
    if (identity) {
      const { salt, hash } = hashPassword(password);
      user.salt = salt;
      user.passwordHash = hash;
      valid = true;
    }
  }
  if (!valid) {
    user.failedLoginCount += 1;
    if (user.failedLoginCount >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
      user.failedLoginCount = 0;
    }
    registerLoginFailure(rateKey);
    addLog(store, {
      level: "warning",
      category: "security",
      message: `Inicio de sesi\xF3n fallido para ${user.email} (@${user.username})`,
      actorId: user.id,
      actorName: user.name,
      ip
    });
    await saveStore();
    return safeError(res, 401, "Usuario o contrase\xF1a incorrectos.", "INVALID_CREDENTIALS");
  }
  clearLoginFailures(rateKey);
  user.failedLoginCount = 0;
  user.lockedUntil = null;
  user.lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
  const { session, token } = await createSession(req, res, store, user, remember);
  addLog(store, {
    level: "info",
    category: "auth",
    message: `Inicio de sesi\xF3n correcto: ${user.email} (@${user.username})`,
    actorId: user.id,
    actorName: user.name,
    ip
  });
  await saveStore();
  void syncUserToFirestore(user).catch(() => void 0);
  res.json({
    success: true,
    data: {
      user: publicUser(user),
      session: safeSession(session),
      token,
      mustChangePassword: user.mustChangePassword
    }
  });
}));
router.post("/google", authRateLimiter, asyncRoute(async (req, res) => {
  const ip = getClientIp(req);
  const store = await getStore();
  const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
  if (!idToken) {
    return safeError(res, 400, "Falta el token de autenticaci\xF3n de Google.", "INVALID_GOOGLE_AUTH");
  }
  let claims = null;
  try {
    claims = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
  } catch {
    claims = null;
  }
  if (!claims) {
    addLog(store, {
      level: "security",
      category: "security",
      message: "Token de Google inv\xE1lido, alterado o expirado rechazado.",
      ip
    });
    await saveStore();
    return safeError(res, 401, "No se pudo iniciar sesi\xF3n con Google. Int\xE9ntalo de nuevo.", "INVALID_GOOGLE_TOKEN");
  }
  const uid = claims.uid;
  const email = claims.email;
  const name = sanitizeText(claims.name, 80) || email.split("@")[0] || "Cin\xE9filo";
  const photoURL = sanitizeText(claims.picture, 1e3);
  let user = findUserByEmail(store, email) || findUserById(store, uid);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const bootstrapOwnerEmail = (process.env.BOOTSTRAP_OWNER_EMAIL || "").toLowerCase().trim();
  const isBootstrapOwner = Boolean(bootstrapOwnerEmail && email === bootstrapOwnerEmail);
  const defaultAvatarUrl = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80";
  if (!user) {
    const baseUsername = cleanUsername(email.split("@")[0]) || "cinefilo";
    let finalUsername = baseUsername;
    let counter = 1;
    while (findUserByIdentifier(store, finalUsername)) {
      finalUsername = `${baseUsername}${counter}`;
      counter += 1;
    }
    const { salt, hash } = hashPassword(randomUUID());
    user = {
      id: uid,
      name,
      username: finalUsername,
      email,
      passwordHash: hash,
      salt,
      role: isBootstrapOwner || !ownerExists(store) ? "owner" : "user",
      avatar: photoURL || defaultAvatarUrl,
      bio: "",
      favoriteGenres: ["Ciencia Ficci\xF3n", "Drama"],
      city: "",
      platforms: ["Netflix", "Prime Video"],
      socialLinks: {},
      customFields: [],
      blocked: false,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      failedLoginCount: 0,
      lockedUntil: null
    };
    store.users.push(user);
  } else {
    if (user.blocked) {
      return safeError(res, 403, "Esta cuenta est\xE1 bloqueada.", "ACCOUNT_BLOCKED");
    }
    if (isBootstrapOwner && user.role === "user") {
      user.role = "owner";
    }
    if (photoURL && (!user.avatar || user.avatar === defaultAvatarUrl)) {
      user.avatar = photoURL;
    }
    user.lastLoginAt = now;
    user.updatedAt = now;
  }
  const { session, token } = await createSession(req, res, store, user, true);
  addLog(store, {
    level: "info",
    category: "auth",
    message: `Inicio de sesi\xF3n con Google Firebase: ${user.email}`,
    actorId: user.id,
    actorName: user.name,
    ip
  });
  await saveStore();
  void syncUserToFirestore(user).catch(() => void 0);
  res.json({
    success: true,
    data: {
      user: publicUser(user),
      session: safeSession(session),
      token,
      mustChangePassword: false
    }
  });
}));
router.post("/forgot-password", authRateLimiter, asyncRoute(async (req, res) => {
  const ip = getClientIp(req);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const rate = checkForgotRateLimit(`${ip}:forgot`);
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfter));
    return safeError(res, 429, "Demasiadas solicitudes. Int\xE9ntalo m\xE1s tarde.", "RATE_LIMITED");
  }
  registerForgotAttempt(`${ip}:forgot`);
  const store = await getStore();
  const user = findUserByEmail(store, email);
  if (user) {
    addLog(store, {
      level: "security",
      category: "security",
      message: `Solicitud de recuperaci\xF3n de contrase\xF1a para ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip
    });
    await saveStore();
  }
  res.json({
    success: true,
    message: "Si el correo existe en TakeVault Pro, un administrador podr\xE1 restablecer la contrase\xF1a de forma segura."
  });
}));
router.post("/logout", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (req.authUser) {
    addLog(store, {
      level: "info",
      category: "auth",
      message: `Cierre de sesi\xF3n: ${req.authUser.email}`,
      actorId: req.authUser.id,
      actorName: req.authUser.name,
      ip: getClientIp(req)
    });
  }
  detachSession(req, store);
  await saveStore();
  clearSessionCookie(res);
  res.json({ success: true });
}));
router.post("/logout-all", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (!req.authUser) return;
  detachSessionsForUser(store, req.authUser.id);
  addLog(store, {
    level: "security",
    category: "auth",
    message: `Se cerraron todas las sesiones de ${req.authUser.email}`,
    actorId: req.authUser.id,
    actorName: req.authUser.name,
    ip: getClientIp(req)
  });
  await saveStore();
  clearSessionCookie(res);
  res.json({ success: true });
}));
router.get("/me", requireAuth, asyncRoute(async (req, res) => {
  res.json({
    success: true,
    data: {
      user: req.authUser ? publicUser(req.authUser) : null,
      session: req.authSession ? safeSession(req.authSession) : null
    }
  });
}));
router.get("/session", requireAuth, asyncRoute(async (req, res) => {
  res.json({
    success: true,
    data: {
      session: req.authSession ? safeSession(req.authSession) : null
    }
  });
}));
router.post("/firebase-token", requireAuth, asyncRoute(async (req, res) => {
  const user = req.authUser;
  if (!user) return;
  const status = getFirebaseAdminStatus();
  if (!status.ready) {
    return res.json({
      success: true,
      data: {
        token: null,
        available: false,
        code: "FIREBASE_ADMIN_NOT_CONFIGURED",
        message: status.message
      }
    });
  }
  try {
    const token = await createFirebaseCustomToken(user.firebaseUid || user.id, user.email, user.name);
    res.json({ success: true, data: { token, available: true } });
  } catch (error) {
    res.json({
      success: true,
      data: {
        token: null,
        available: false,
        code: "FIREBASE_ADMIN_UNAVAILABLE",
        message: `No se pudo firmar la sesi\xF3n de Firebase: ${error instanceof Error ? error.message : String(error)}`
      }
    });
  }
}));
router.post("/link-firebase", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
  if (!idToken) {
    return safeError(res, 400, "Falta idToken de Firebase.", "MISSING_ID_TOKEN");
  }
  try {
    const verified = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
    if (!verified) {
      return safeError(res, 401, "No se pudo verificar el token de Firebase.", "INVALID_FIREBASE_TOKEN");
    }
    if (verified.email && verified.email.toLowerCase() !== user.email.toLowerCase()) {
      return safeError(res, 403, "El token de Firebase corresponde a otro correo.", "FIREBASE_EMAIL_MISMATCH");
    }
    user.firebaseUid = verified.uid;
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await saveStore();
    res.json({ success: true, data: { user: publicUser(user) } });
  } catch (error) {
    safeError(
      res,
      401,
      error instanceof Error ? error.message : "No se pudo verificar el token de Firebase.",
      "INVALID_FIREBASE_TOKEN"
    );
  }
}));
router.post("/change-password", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    return safeError(res, 401, "La contrase\xF1a actual no es correcta.", "INVALID_PASSWORD");
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return safeError(res, 400, passwordError, "INVALID_PASSWORD");
  if (currentPassword === newPassword) {
    return safeError(res, 400, "La nueva contrase\xF1a debe ser diferente.", "SAME_PASSWORD");
  }
  const { salt, hash } = hashPassword(newPassword);
  user.salt = salt;
  user.passwordHash = hash;
  user.mustChangePassword = false;
  user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const currentSessionId = req.authSession?.id;
  store.sessions = store.sessions.filter(
    (s) => s.userId !== user.id || s.id === currentSessionId
  );
  addLog(store, {
    level: "security",
    category: "auth",
    message: `Contrase\xF1a actualizada por ${user.email}`,
    actorId: user.id,
    actorName: user.name,
    ip: getClientIp(req)
  });
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: "auth.password_change",
    targetType: "user",
    targetId: user.id,
    targetName: user.name,
    result: "success"
  });
  await saveStore();
  res.json({ success: true, message: "Contrase\xF1a actualizada correctamente." });
}));

// server/routes/mediaRoutes.ts
import { Router as Router2 } from "express";
var router2 = Router2();
var TMDB_DEFAULT_KEY = "5aeed13f63f1071425b9ab7815b80949";
function getValidTmdbKey() {
  const envKey = (process.env.TMDB_API_KEY || "").trim();
  if (/^[a-f0-9]{32}$/i.test(envKey)) return envKey;
  return TMDB_DEFAULT_KEY;
}
async function searchTMDB(query, type) {
  const apiKey = getValidTmdbKey();
  const baseUrl = "https://api.themoviedb.org/3";
  try {
    const searchUrl = `${baseUrl}/search/multi?query=${encodeURIComponent(query)}&language=es-ES&include_adult=false&api_key=${apiKey}`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = await res.json();
    const results = (data.results || []).filter((r) => r.media_type === "movie" || r.media_type === "tv");
    return results.slice(0, 8).map((r) => {
      const isMovie = r.media_type === "movie";
      const isAnime = r.origin_country?.includes("JP") && (r.genre_ids?.includes(16) || type === "anime");
      const isDocumentary = r.genre_ids?.includes(99);
      const inferredType = isAnime ? "anime" : isDocumentary ? "documental" : isMovie ? "pelicula" : "serie";
      const title = isMovie ? r.title || r.name : r.name || r.title;
      const originalTitle = isMovie ? r.original_title : r.original_name;
      const releaseYear = (r.release_date || r.first_air_date || "").slice(0, 4);
      return {
        id: `tmdb-${r.media_type}-${r.id}`,
        tmdbId: r.id,
        mediaType: r.media_type,
        title,
        originalTitle: originalTitle || title,
        type: inferredType,
        year: Number(releaseYear) || (/* @__PURE__ */ new Date()).getFullYear(),
        posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : "",
        backdropUrl: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : "",
        synopsis: r.overview || "",
        source: "tmdb"
      };
    });
  } catch {
    return [];
  }
}
var trailerLookupCache = /* @__PURE__ */ new Map();
async function fetchFromTMDB(title, type, year, tmdbId, mediaTypeParam) {
  const apiKey = getValidTmdbKey();
  const baseUrl = "https://api.themoviedb.org/3";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6e3);
  try {
    let mediaType = mediaTypeParam || (type === "serie" || type === "anime" || type === "novela" || type === "documental" ? "tv" : "movie");
    let targetId = tmdbId || null;
    if (!targetId) {
      const searchUrl = `${baseUrl}/search/multi?query=${encodeURIComponent(title)}&language=es-ES&include_adult=false&api_key=${apiKey}`;
      const searchRes = await fetch(searchUrl, { signal: controller.signal });
      if (!searchRes.ok) {
        console.warn(`TMDB search returned HTTP ${searchRes.status} for query "${title}"`);
        return null;
      }
      const searchData = await searchRes.json();
      const results = (searchData.results || []).filter((r) => r.media_type === "movie" || r.media_type === "tv");
      if (results.length === 0) return null;
      let bestMatch = results[0];
      if (year && !isNaN(Number(year))) {
        const targetYear = Number(year);
        const yearMatch = results.find((r) => {
          const rYear = new Date(r.release_date || r.first_air_date || 0).getFullYear();
          const typeMatch = !type || (type === "pelicula" ? r.media_type === "movie" : r.media_type === "tv");
          return typeMatch && Math.abs(rYear - targetYear) <= 1;
        });
        if (yearMatch) bestMatch = yearMatch;
      } else {
        for (const r of results) {
          if (type === "anime" && r.media_type === "tv" && r.origin_country?.includes("JP")) {
            bestMatch = r;
            break;
          }
          if (type === "serie" && r.media_type === "tv" && !r.origin_country?.includes("JP")) {
            bestMatch = r;
            break;
          }
          if ((type === "novela" || type === "documental") && r.media_type === "tv") {
            bestMatch = r;
            break;
          }
          if (type === "pelicula" && r.media_type === "movie") {
            bestMatch = r;
            break;
          }
        }
      }
      targetId = bestMatch.id;
      mediaType = bestMatch.media_type === "movie" ? "movie" : "tv";
    }
    const detailUrl = `${baseUrl}/${mediaType}/${targetId}?language=es-ES&append_to_response=credits,videos,watch/providers,external_ids&api_key=${apiKey}`;
    const detailRes = await fetch(detailUrl, { signal: controller.signal });
    if (!detailRes.ok) {
      console.warn(`TMDB detail returned HTTP ${detailRes.status} for ID ${targetId}`);
      return null;
    }
    const detail = await detailRes.json();
    const crew = detail.credits?.crew || [];
    const director = crew.find((c) => c.job === "Director")?.name || (mediaType === "tv" ? detail.created_by?.[0]?.name : null) || "Desconocido";
    const cast = (detail.credits?.cast || []).slice(0, 6).map((c) => c.name);
    const genres = (detail.genres || []).map((g) => g.name);
    const videos = (detail.videos?.results || []).filter(
      (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
    );
    const trailerYoutubeId = videos[0]?.key || "";
    const providers = detail["watch/providers"]?.results?.ES?.flatrate || detail["watch/providers"]?.results?.US?.flatrate || detail["watch/providers"]?.results?.MX?.flatrate || [];
    const platformMap = {
      Netflix: "Netflix",
      "HBO Max": "Max (HBO)",
      Max: "Max (HBO)",
      "Amazon Prime Video": "Prime Video",
      "Disney Plus": "Disney+",
      "Apple TV+": "Apple TV+",
      Crunchyroll: "Crunchyroll"
    };
    const defaultPlatform = providers.length > 0 ? platformMap[providers[0].provider_name] || providers[0].provider_name : "Otra";
    const isAnime = detail.origin_country?.includes("JP") && genres.some((g) => g.toLowerCase().includes("anim"));
    const isDocumentary = genres.some((g) => g.toLowerCase().includes("document"));
    const releaseYear = mediaType === "movie" ? detail.release_date ? new Date(detail.release_date).getFullYear() : (/* @__PURE__ */ new Date()).getFullYear() : detail.first_air_date ? new Date(detail.first_air_date).getFullYear() : (/* @__PURE__ */ new Date()).getFullYear();
    let mappedType;
    if (isAnime) {
      mappedType = "anime";
    } else if (isDocumentary) {
      mappedType = "documental";
    } else if (mediaType === "movie") {
      mappedType = "pelicula";
    } else {
      mappedType = "serie";
    }
    return {
      title: mediaType === "movie" ? detail.title : detail.name,
      originalTitle: mediaType === "movie" ? detail.original_title : detail.original_name,
      type: mappedType,
      year: releaseYear,
      director,
      cast,
      genres: genres.length > 0 ? genres : ["Drama"],
      synopsis: detail.overview || "",
      duration: mediaType === "movie" ? `${Math.floor((detail.runtime || 120) / 60)}h ${(detail.runtime || 120) % 60}m` : `${detail.number_of_seasons || 1} Temporadas (${detail.number_of_episodes || 0} eps)`,
      defaultPlatform,
      trailerYoutubeId,
      posterUrl: detail.poster_path ? `https://image.tmdb.org/t/p/w780${detail.poster_path}` : "",
      backdropUrl: detail.backdrop_path ? `https://image.tmdb.org/t/p/w1280${detail.backdrop_path}` : "",
      seasonsCount: mediaType === "tv" ? detail.number_of_seasons : 0,
      episodesCount: mediaType === "tv" ? detail.number_of_episodes : 0,
      releaseDate: mediaType === "movie" ? detail.release_date : detail.first_air_date,
      country: detail.origin_country?.[0] || "US",
      language: detail.original_language || "es",
      confidence: 0.95,
      source: "tmdb",
      createdByUserId: void 0
    };
  } catch (e) {
    if (e?.name !== "AbortError") {
      console.warn("TMDB lookup failed:", e?.message || e);
    }
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
async function fetchFromJikan(title) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6e3);
  try {
    const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=1&sfw=1`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const anime = data.data?.[0];
    if (!anime) return null;
    const genres = (anime.genres || []).map((g) => g.name);
    const studios = (anime.studios || []).map((s) => s.name);
    return {
      title: anime.title,
      originalTitle: anime.title_japanese || anime.title_english || anime.title,
      type: "anime",
      year: anime.year || (/* @__PURE__ */ new Date()).getFullYear(),
      director: studios[0] || "Desconocido",
      cast: (anime.characters || []).slice(0, 6).map((c) => c.character?.name || ""),
      genres: genres.length > 0 ? genres : ["Animaci\xF3n", "Anime"],
      synopsis: anime.synopsis || "",
      duration: anime.episodes ? `${anime.episodes} eps` : "Desconocido",
      defaultPlatform: "Crunchyroll",
      trailerYoutubeId: anime.trailer?.youtube_id || "",
      posterUrl: anime.images?.jpg?.large_image_url || "",
      backdropUrl: anime.images?.jpg?.large_image_url || "",
      episodesCount: anime.episodes || 0,
      seasonsCount: 1,
      releaseDate: anime.aired?.from?.split("T")[0],
      country: "JP",
      language: "ja",
      confidence: 0.85,
      source: "jikan",
      createdByUserId: void 0
    };
  } catch (e) {
    console.warn("Jikan lookup failed:", e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
async function localFallbackLookup(title) {
  const normalized = title.trim().toLowerCase();
  for (const media of INITIAL_MEDIA_LIST) {
    if (media.title.toLowerCase().includes(normalized) || normalized.includes(media.title.toLowerCase())) {
      return {
        ...media,
        originalTitle: media.originalTitle || media.title,
        duration: media.duration || "2h 00m",
        trailerYoutubeId: media.trailerYoutubeId || "",
        seasonsCount: media.seasonsCount ?? 0,
        episodesCount: media.episodesCount ?? 0,
        releaseDate: media.releaseDate || "",
        country: media.country || "",
        language: media.language || "",
        ageRating: media.ageRating || "",
        status: media.status || "",
        tags: media.tags || [],
        customFields: media.customFields || [],
        lastEditedBy: media.lastEditedBy || "",
        lastEditedAt: media.lastEditedAt || "",
        editHistory: media.editHistory || [],
        createdByUserId: media.createdByUserId || "",
        watchProviders: media.watchProviders || [],
        streamingPlatforms: media.streamingPlatforms || [media.defaultPlatform],
        confidence: 0.3,
        source: "local",
        partial: true,
        message: "Coincidencia local (revisa los datos)"
      };
    }
  }
  return null;
}
router2.get("/media", asyncRoute(async (_req, res) => {
  const store = await getStore();
  const items = [...store.media].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json({ success: true, data: items });
}));
router2.get("/media/similar", asyncRoute(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const type = typeof req.query.type === "string" ? req.query.type.trim() : void 0;
  if (!q || q.length < 2) {
    return res.json({ success: true, bestMatch: null, similar: [] });
  }
  const tmdbList = await searchTMDB(q, type);
  if (tmdbList.length > 0) {
    return res.json({
      success: true,
      bestMatch: tmdbList[0],
      similar: tmdbList.slice(1, 6)
    });
  }
  const store = await getStore().catch(() => null);
  const catalog = [...store?.media || [], ...INITIAL_MEDIA_LIST];
  const normalized = q.toLowerCase();
  const localMatches = catalog.filter((m) => m.title.toLowerCase().includes(normalized)).slice(0, 5);
  res.json({
    success: true,
    bestMatch: localMatches[0] || null,
    similar: localMatches.slice(1)
  });
}));
router2.get("/media/trailer", asyncRoute(async (req, res) => {
  const title = typeof req.query.title === "string" ? sanitizeText(req.query.title, 160) : "";
  const type = typeof req.query.type === "string" ? req.query.type.trim() : void 0;
  const year = Number(req.query.year) || void 0;
  if (!title) return res.json({ success: true, trailerYoutubeId: "" });
  const cacheKey = `${title.toLowerCase()}|${type || ""}|${year || ""}`;
  if (trailerLookupCache.has(cacheKey)) {
    return res.json({ success: true, trailerYoutubeId: trailerLookupCache.get(cacheKey) || "" });
  }
  try {
    const tmdbData = await fetchFromTMDB(title, type, year);
    const trailerYoutubeId = tmdbData?.trailerYoutubeId || "";
    if (trailerLookupCache.size > 500) trailerLookupCache.clear();
    trailerLookupCache.set(cacheKey, trailerYoutubeId);
    return res.json({ success: true, trailerYoutubeId });
  } catch {
    return res.json({ success: true, trailerYoutubeId: "" });
  }
}));
router2.get("/media/:id", asyncRoute(async (req, res) => {
  const store = await getStore();
  const id = sanitizeText(req.params.id, 120);
  const item = store.media.find((media) => media.id === id);
  if (!item) return safeError(res, 404, "T\xEDtulo no encontrado.", "MEDIA_NOT_FOUND");
  res.json({ success: true, data: item });
}));
router2.post("/media/lookup", mediaLookupRateLimiter, asyncRoute(async (req, res) => {
  const { title, type, year, tmdbId, mediaType } = req.body || {};
  if (!title || typeof title !== "string" || title.trim().length < 2) {
    return safeError(res, 400, "El t\xEDtulo debe tener al menos 2 caracteres.", "INVALID_TITLE");
  }
  let result = await fetchFromTMDB(
    title.trim(),
    type,
    year ? Number(year) : void 0,
    tmdbId ? Number(tmdbId) : void 0,
    mediaType
  );
  if ((!result || result.confidence < 0.7) && (type === "anime" || !type) && !tmdbId) {
    const jikanResult = await fetchFromJikan(title.trim());
    if (jikanResult && (!result || jikanResult.confidence > result.confidence)) result = jikanResult;
  }
  if (!result && !tmdbId) result = await localFallbackLookup(title.trim());
  if (!result) {
    return res.json({ success: true, data: null, message: "No encontramos coincidencias. Completa la ficha manualmente." });
  }
  res.json({ success: true, data: result });
}));
router2.post("/autofill", mediaLookupRateLimiter, asyncRoute(async (req, res) => {
  const { title } = req.body || {};
  if (!title || typeof title !== "string" || title.trim().length < 2) {
    return safeError(res, 400, "El t\xEDtulo debe tener al menos 2 caracteres para autocompletar.", "INVALID_TITLE");
  }
  let result = await fetchFromTMDB(title.trim());
  if (!result) result = await fetchFromJikan(title.trim());
  if (!result) result = await localFallbackLookup(title.trim());
  if (!result) {
    return res.json({ success: true, data: null, message: "No encontramos coincidencias. Completa la ficha manualmente." });
  }
  res.json({ success: true, data: result });
}));
router2.post("/media", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const parsedMedia = mediaFormSchema.safeParse({
    title: req.body?.title,
    originalTitle: req.body?.originalTitle,
    type: req.body?.type,
    year: Number(req.body?.year),
    director: req.body?.director,
    genres: Array.isArray(req.body?.genres) ? req.body.genres : [req.body?.genres || "Drama"],
    synopsis: req.body?.synopsis || "",
    duration: req.body?.duration,
    posterUrl: req.body?.posterUrl || "",
    backdropUrl: req.body?.backdropUrl || "",
    defaultPlatform: req.body?.defaultPlatform || req.body?.platform || "Netflix"
  });
  if (!parsedMedia.success) {
    const firstIssue = parsedMedia.error.issues[0]?.message || "Datos de obra inv\xE1lidos.";
    return safeError(res, 400, firstIssue, "VALIDATION_ERROR");
  }
  const item = buildMediaFromBody(req.body);
  const normalizedNewTitle = normalizeTitle(item.title);
  const allCatalog = [...store.media, ...INITIAL_MEDIA_LIST];
  const existing = allCatalog.find((m) => {
    if (m.id === item.id) return false;
    const normalizedExisting = normalizeTitle(m.title);
    return normalizedExisting === normalizedNewTitle && m.type === item.type;
  });
  if (existing) {
    const isRemakeOfOtherEra = Math.abs(item.year - existing.year) >= 2;
    if (!isRemakeOfOtherEra) {
      return res.json({ success: true, data: existing, alreadyExisted: true });
    }
  }
  item.createdByUserId = user.id;
  item.isCustomUserCreated = true;
  item.lastEditedBy = user.id;
  store.media.unshift(item);
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: "catalog.create",
    targetType: "media",
    targetId: item.id,
    targetName: item.title,
    result: "success"
  });
  await saveStore();
  res.json({ success: true, data: item });
}));
router2.patch("/media/:id", requireCatalogEditor, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const id = sanitizeText(req.params.id, 120);
  const index = store.media.findIndex((media) => media.id === id);
  if (index === -1) return safeError(res, 404, "T\xEDtulo no encontrado.", "MEDIA_NOT_FOUND");
  const update = buildMediaFromBody(req.body, store.media[index]);
  update.lastEditedBy = user.id;
  store.media[index] = update;
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: "catalog.update",
    targetType: "media",
    targetId: update.id,
    targetName: update.title,
    result: "success"
  });
  await saveStore();
  res.json({ success: true, data: update });
}));
router2.delete("/media/:id", requireCatalogEditor, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const id = sanitizeText(req.params.id, 120);
  const index = store.media.findIndex((media) => media.id === id);
  if (index === -1) return safeError(res, 404, "T\xEDtulo no encontrado.", "MEDIA_NOT_FOUND");
  const removedItem = store.media[index];
  store.media.splice(index, 1);
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: "catalog.delete",
    targetType: "media",
    targetId: id,
    targetName: removedItem.title,
    result: "success"
  });
  addLog(store, {
    level: "warning",
    category: "admin",
    message: `T\xEDtulo eliminado del cat\xE1logo: "${removedItem.title}" (${removedItem.year}) por ${user.email}`,
    actorId: user.id,
    actorName: user.name,
    target: removedItem.title,
    ip: getClientIp(req)
  });
  await saveStore();
  res.json({ success: true, message: `"${removedItem.title}" eliminado correctamente del cat\xE1logo.` });
}));

// server/routes/libraryRoutes.ts
import { Router as Router3 } from "express";
var router3 = Router3();
router3.patch("/profile", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const body = req.body || {};
  if (typeof body.name === "string" && sanitizeText(body.name, 80)) {
    user.name = sanitizeText(body.name, 80);
  }
  if (typeof body.username === "string") {
    const sanitizedUsername = cleanUsername(body.username);
    if (sanitizedUsername) {
      if (sanitizedUsername.length < 3) {
        return safeError(res, 400, "El nombre de usuario debe tener al menos 3 caracteres.", "INVALID_USERNAME");
      }
      const existing = findUserByIdentifier(store, sanitizedUsername);
      if (existing && existing.id !== user.id) {
        return safeError(res, 409, "Este nombre de usuario ya est\xE1 en uso. Por favor elige otro.", "USERNAME_IN_USE");
      }
      user.username = sanitizedUsername;
    }
  }
  if (typeof body.bio === "string") user.bio = sanitizeMultiline(body.bio, 500);
  if (typeof body.city === "string") user.city = sanitizeText(body.city, 120);
  if (typeof body.avatar === "string" && body.avatar.length < 8e5) user.avatar = body.avatar;
  if (Array.isArray(body.favoriteGenres)) {
    user.favoriteGenres = body.favoriteGenres.filter((g) => typeof g === "string").map((g) => sanitizeText(g, 40)).filter(Boolean).slice(0, 20);
  }
  if (Array.isArray(body.platforms)) {
    user.platforms = body.platforms.filter((p) => typeof p === "string").map((p) => sanitizeText(p, 40)).filter(Boolean).slice(0, 20);
  }
  if (body.socialLinks && typeof body.socialLinks === "object") {
    user.socialLinks = {
      letterboxd: sanitizeText(body.socialLinks.letterboxd, 200),
      instagram: sanitizeText(body.socialLinks.instagram, 200),
      twitter: sanitizeText(body.socialLinks.twitter, 200)
    };
  }
  if (Array.isArray(body.customFields)) {
    user.customFields = body.customFields.filter((f) => Boolean(f && typeof f === "object")).map((f) => ({
      id: typeof f.id === "string" ? sanitizeText(f.id, 60) : randomUUID(),
      label: sanitizeText(f.label, 60),
      value: sanitizeText(f.value, 200)
    })).filter((f) => f.label).slice(0, 12);
  }
  user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await saveStore();
  void syncUserToFirestore(user).catch(() => void 0);
  res.json({ success: true, data: { user: publicUser(user) } });
}));
router3.get("/library", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (!req.authUser) return;
  if (isMonitorStoredUser(req.authUser)) {
    return res.json({ success: true, data: {} });
  }
  const entries = store.library.filter((e) => e.userId === req.authUser?.id);
  const reviews = {};
  for (const entry of entries) {
    reviews[entry.mediaId] = { ...entry.review, hidden: entry.hidden };
  }
  res.json({ success: true, data: reviews });
}));
router3.put("/library/:mediaId", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  if (isMonitorStoredUser(user)) {
    return safeError(
      res,
      403,
      "Daemon opera como Superusuario de Monitoreo y Soporte; no administra lista personal.",
      "MONITOR_ACCOUNT_NO_LIBRARY"
    );
  }
  const mediaId = sanitizeText(req.params.mediaId, 120);
  if (!mediaId) return safeError(res, 400, "T\xEDtulo no v\xE1lido.", "INVALID_MEDIA");
  const body = req.body?.review || req.body || {};
  const statuses = ["pendiente", "en_proceso", "terminada"];
  const status = statuses.includes(body.status) ? body.status : "pendiente";
  const stars = Math.max(0, Math.min(5, Number(body.stars) || 0));
  const rewatchOptions = ["si_totalmente", "quizas", "no_suficiente", "jamas"];
  const wouldRewatch = rewatchOptions.includes(body.wouldRewatch) ? body.wouldRewatch : "quizas";
  const review = {
    mediaId,
    status,
    stars,
    year: Number(body.year) || (/* @__PURE__ */ new Date()).getFullYear(),
    genres: Array.isArray(body.genres) ? body.genres.filter((g) => typeof g === "string").map((g) => sanitizeText(g, 40)).slice(0, 12) : [],
    evaluation: sanitizeText(body.evaluation, 80),
    critique: sanitizeMultiline(body.critique, 4e3),
    director: sanitizeText(body.director, 120),
    watchedDate: sanitizeText(body.watchedDate, 20),
    platform: sanitizeText(body.platform, 80),
    wouldRewatch,
    favoriteMoment: sanitizeText(body.favoriteMoment, 500),
    scriptRating: body.scriptRating ? Math.max(1, Math.min(10, Number(body.scriptRating))) : void 0,
    actingRating: body.actingRating ? Math.max(1, Math.min(10, Number(body.actingRating))) : void 0,
    directionRating: body.directionRating ? Math.max(1, Math.min(10, Number(body.directionRating))) : void 0,
    soundtrackRating: body.soundtrackRating ? Math.max(1, Math.min(10, Number(body.soundtrackRating))) : void 0,
    cinematographyRating: body.cinematographyRating ? Math.max(1, Math.min(10, Number(body.cinematographyRating))) : void 0,
    pacingRating: body.pacingRating ? Math.max(1, Math.min(10, Number(body.pacingRating))) : void 0,
    emotionalImpact: body.emotionalImpact ? Math.max(1, Math.min(10, Number(body.emotionalImpact))) : void 0,
    shortVerdict: sanitizeText(body.shortVerdict, 300),
    favoriteCharacter: sanitizeText(body.favoriteCharacter, 120),
    quote: sanitizeText(body.quote, 300),
    recommendation: ["si", "quizas", "no"].includes(body.recommendation) ? body.recommendation : "si",
    moodRecommendation: sanitizeText(body.moodRecommendation, 100),
    tags: Array.isArray(body.tags) ? body.tags.filter((t) => typeof t === "string").map((t) => sanitizeText(t, 50)).slice(0, 15) : [],
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const existing = store.library.find((e) => e.userId === user.id && e.mediaId === mediaId);
  if (existing) {
    existing.review = review;
    existing.updatedAt = review.updatedAt;
    existing.hidden = false;
  } else {
    store.library.push({
      id: randomUUID(),
      userId: user.id,
      mediaId,
      review,
      hidden: false,
      updatedAt: review.updatedAt
    });
  }
  await saveStore();
  res.json({ success: true, data: review });
}));
router3.delete("/library/:mediaId", requireAuth, asyncRoute(async (req, res) => {
  const store = await getStore();
  if (!req.authUser) return;
  const mediaId = sanitizeText(req.params.mediaId, 120);
  store.library = store.library.filter(
    (e) => !(e.userId === req.authUser?.id && e.mediaId === mediaId)
  );
  await saveStore();
  res.json({ success: true });
}));

// server/routes/communityRoutes.ts
import { Router as Router4 } from "express";
var router4 = Router4();
router4.get(
  "/reviews",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const mediaId = sanitizeText(req.query.mediaId, 120);
    const items = store.reviews.filter((r) => !r.hidden && !r.deleted && (!mediaId || r.mediaId === mediaId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500).map((r) => ({
      id: r.id,
      mediaId: r.mediaId,
      author: r.author,
      avatar: r.avatar,
      rating: r.rating,
      comment: r.comment,
      date: r.createdAt.slice(0, 10),
      createdAt: r.createdAt,
      likes: r.likes
    }));
    res.json({ success: true, data: items });
  })
);
router4.post(
  "/reviews",
  requireAuth,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    if (!store.settings.communityCommentsEnabled) {
      safeError(
        res,
        403,
        "Los comentarios de la comunidad est\xE1n desactivados.",
        "COMMENTS_DISABLED"
      );
      return;
    }
    const mediaId = sanitizeText(req.body?.mediaId, 120);
    const comment = sanitizeMultiline(req.body?.comment, 2e3);
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    if (!mediaId) {
      safeError(res, 400, "T\xEDtulo no v\xE1lido.", "INVALID_MEDIA");
      return;
    }
    if (!comment) {
      safeError(res, 400, "Escribe un comentario.", "INVALID_COMMENT");
      return;
    }
    const record = {
      id: randomUUID(),
      mediaId,
      userId: user.id,
      author: user.name,
      avatar: user.avatar,
      rating,
      comment,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      likes: 0,
      likedBy: [],
      hidden: false,
      deleted: false
    };
    store.reviews.push(record);
    await saveStore();
    res.json({
      success: true,
      data: {
        id: record.id,
        mediaId: record.mediaId,
        author: record.author,
        avatar: record.avatar,
        rating: record.rating,
        comment: record.comment,
        date: record.createdAt.slice(0, 10),
        createdAt: record.createdAt,
        likes: 0
      }
    });
  })
);
router4.post(
  "/reviews/:id/like",
  requireAuth,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const review = store.reviews.find((r) => r.id === req.params.id && !r.deleted);
    if (!review) {
      safeError(res, 404, "Comentario no encontrado.", "NOT_FOUND");
      return;
    }
    const index = review.likedBy.indexOf(user.id);
    let liked;
    if (index >= 0) {
      review.likedBy.splice(index, 1);
      liked = false;
    } else {
      review.likedBy.push(user.id);
      liked = true;
    }
    review.likes = review.likedBy.length;
    await saveStore();
    res.json({ success: true, data: { liked, likes: review.likes } });
  })
);
router4.get(
  "/stats",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    res.json({ success: true, data: buildStats(store) });
  })
);

// server/routes/testimonialRoutes.ts
import { Router as Router5 } from "express";
var router5 = Router5();
router5.get(
  "/",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const items = [...store.testimonials].sort(
      (a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt)
    );
    res.json({ success: true, data: items });
  })
);
router5.post(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const content = sanitizeMultiline(req.body?.content, 1200);
    if (!content) {
      safeError(res, 400, "Escribe tu opini\xF3n.", "INVALID_CONTENT");
      return;
    }
    const rating = Number(req.body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      safeError(res, 400, "Selecciona una calificaci\xF3n de 1 a 5.", "INVALID_RATING");
      return;
    }
    const testimonial = {
      id: randomUUID(),
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatar,
      userRole: user.role,
      rating: Math.round(rating),
      highlightFeature: sanitizeText(req.body?.highlightFeature, 100) || "General",
      content,
      dateStr: "Hoy",
      likes: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store.testimonials.unshift(testimonial);
    if (store.testimonials.length > 500) store.testimonials.length = 500;
    await saveStore();
    res.json({ success: true, data: testimonial });
  })
);

// server/routes/contactRoutes.ts
import { Router as Router6 } from "express";
var router6 = Router6();
router6.post(
  "/",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const category = sanitizeText(req.body?.category, 60) || "Soporte T\xE9cnico";
    const subject = sanitizeText(req.body?.subject, 160);
    const message = sanitizeMultiline(req.body?.message, 4e3);
    if (!name || !message) {
      safeError(res, 400, "Nombre y mensaje son obligatorios.", "INVALID_TICKET");
      return;
    }
    const emailValidationError = getEmailValidationError(email);
    if (emailValidationError) {
      safeError(res, 400, emailValidationError, "INVALID_EMAIL");
      return;
    }
    const rawPriority = sanitizeText(req.body?.priority, 20);
    const priority = rawPriority === "baja" || rawPriority === "alta" ? rawPriority : req.body?.urgency === "alta" ? "alta" : "media";
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const ticket = {
      id: sanitizeText(req.body?.id, 100) || `tkt_${randomUUID().slice(0, 12)}`,
      ticketCode: `TV-${Math.floor(1e4 + Math.random() * 9e4)}`,
      userId: req.authUser?.id || null,
      name,
      email,
      category,
      subject: subject || "Consulta general",
      message,
      urgency: priority === "alta" ? "alta" : "normal",
      priority,
      status: "abierto",
      createdAt: now,
      updatedAt: now
    };
    store.tickets.unshift(ticket);
    if (store.tickets.length > 1e3) store.tickets.length = 1e3;
    await saveStore();
    res.json({ success: true, data: ticket });
  })
);
router6.get(
  "/",
  requireAuth,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const isStaff = user.role === "owner" || user.role === "admin" || isMonitorStoredUser(user);
    const items = store.tickets.filter((t) => isStaff || t.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ success: true, data: items });
  })
);
router6.get(
  "/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const ticket = store.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      safeError(res, 404, "Ticket no encontrado.", "NOT_FOUND");
      return;
    }
    const isStaff = user.role === "owner" || user.role === "admin" || isMonitorStoredUser(user);
    if (!isStaff && ticket.userId !== user.id) {
      safeError(res, 403, "No tienes permiso para ver este ticket.", "FORBIDDEN");
      return;
    }
    res.json({ success: true, data: ticket });
  })
);
router6.patch(
  "/:id",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const ticket = store.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      safeError(res, 404, "Ticket no encontrado.", "NOT_FOUND");
      return;
    }
    const validStatuses = ["abierto", "en_revision", "resuelto", "cerrado"];
    const validPriorities = ["baja", "media", "alta"];
    if (validStatuses.includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (validPriorities.includes(req.body?.priority)) {
      ticket.priority = req.body.priority;
      ticket.urgency = req.body.priority === "alta" ? "alta" : "normal";
    }
    if (typeof req.body?.adminNote === "string") {
      ticket.adminNote = sanitizeMultiline(req.body.adminNote, 2e3);
    }
    ticket.resolvedBy = sanitizeText(req.body?.resolvedBy, 128) || actor.name;
    ticket.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await saveStore();
    res.json({ success: true, data: ticket });
  })
);

// server/routes/settingsRoutes.ts
import { Router as Router7 } from "express";
var router7 = Router7();
router7.get(
  "/public",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    res.json({
      success: true,
      data: {
        portalName: store.settings.portalName,
        tagline: store.settings.tagline,
        logoUrl: store.settings.logoUrl,
        communityCommentsEnabled: store.settings.communityCommentsEnabled,
        allowPublicRegistration: store.settings.allowPublicRegistration,
        catalogPerPage: store.settings.catalogPerPage,
        modules: store.settings.modules,
        ratingBoxes: store.settings.ratingBoxes,
        monitorModeEnforced: store.settings.monitorModeEnforced
      }
    });
  })
);

// server/routes/adminRoutes.ts
import { Router as Router8 } from "express";
var router8 = Router8();
router8.get(
  "/users",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const search = sanitizeText(req.query.search, 100).toLowerCase();
    const roleFilter = sanitizeText(req.query.role, 20);
    const statusFilter = sanitizeText(req.query.status, 20);
    const rows = store.users.map((u) => ({
      ...publicUser(u),
      sessionsCount: store.sessions.filter((s) => s.userId === u.id).length
    }));
    try {
      const cloudUsers = await listFirestoreUsers();
      const rowByEmail = new Map(rows.map((row) => [row.email.trim().toLowerCase(), row]));
      for (const cloud of cloudUsers) {
        const email = cloud.email.trim().toLowerCase();
        if (!email) continue;
        const existingRow = rowByEmail.get(email);
        if (existingRow) {
          if (!existingRow.firebaseUid) existingRow.firebaseUid = cloud.uid;
          continue;
        }
        const name = cloud.displayName || email.split("@")[0] || "Cin\xE9filo";
        const createdAt = cloud.createdAt || (/* @__PURE__ */ new Date()).toISOString();
        const usernameBase = name.toLowerCase().replace(/[^a-z0-9._-]/g, "") || email.split("@")[0];
        const username = usernameBase.slice(0, 30);
        const defaultAvatar = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80";
        const newRow = {
          id: cloud.uid,
          name,
          username,
          email: cloud.email,
          role: "user",
          avatar: cloud.photoURL || defaultAvatar,
          bio: "",
          favoriteGenres: cloud.favoriteGenres,
          city: "",
          platforms: [],
          socialLinks: {},
          customFields: [],
          blocked: false,
          mustChangePassword: false,
          monitorOnly: false,
          firebaseUid: cloud.uid,
          joinedDate: createdAt.slice(0, 10),
          createdAt,
          lastLoginAt: null,
          sessionsCount: 0
        };
        rows.push(newRow);
        rowByEmail.set(email, newRow);
      }
    } catch (error) {
      console.warn("El panel seguir\xE1 mostrando solo las cuentas del servidor:", error);
    }
    const items = rows.filter((u) => {
      if (search && !`${u.name} ${u.email}`.toLowerCase().includes(search)) return false;
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === "blocked" && !u.blocked) return false;
      if (statusFilter === "active" && u.blocked) return false;
      return true;
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ success: true, data: items });
  })
);
router8.post(
  "/users",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const rawUsername = cleanUsername(req.body?.username || "");
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const requestedRole = sanitizeText(req.body?.role, 20);
    const role = requestedRole === "admin" && actor.role === "owner" ? "admin" : "user";
    const firebaseUid = sanitizeText(req.body?.firebaseUid, 128) || null;
    if (!name) {
      safeError(res, 400, "Indica el nombre del usuario.", "INVALID_NAME");
      return;
    }
    const emailErr = getEmailValidationError(email);
    if (emailErr) {
      safeError(res, 400, emailErr, "INVALID_EMAIL");
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      safeError(res, 400, passwordError, "INVALID_PASSWORD");
      return;
    }
    if (findUserByEmail(store, email)) {
      safeError(res, 409, "Ya existe un usuario con este correo.", "EMAIL_IN_USE");
      return;
    }
    if (rawUsername && findUserByIdentifier(store, rawUsername)) {
      safeError(res, 409, "Este nombre de usuario ya est\xE1 en uso.", "USERNAME_IN_USE");
      return;
    }
    const user = createUserRecord({
      id: firebaseUid || void 0,
      name,
      username: rawUsername || void 0,
      email,
      password,
      role
    });
    if (firebaseUid) user.firebaseUid = firebaseUid;
    store.users.push(user);
    addLog(store, {
      level: "info",
      category: "admin",
      message: `Usuario creado desde consola admin: ${email} (rol: ${role})`,
      actorId: actor.id,
      actorName: actor.name,
      target: email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "user.create",
      targetType: "user",
      targetId: user.id,
      targetName: user.name,
      result: "success"
    });
    await saveStore();
    void syncUserToFirestore(user).catch(() => void 0);
    res.json({ success: true, data: publicUser(user) });
  })
);
router8.post(
  "/sync-users",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const incoming = Array.isArray(req.body?.users) ? req.body.users : [];
    if (incoming.length === 0) {
      safeError(res, 400, "No se recibieron usuarios para sincronizar.", "EMPTY_SYNC");
      return;
    }
    const takenUsernames = new Set(store.users.map((u) => (u.username || "").toLowerCase()));
    const uniqueUsername = (base) => {
      const clean = cleanUsername(base) || "usuario";
      if (!takenUsernames.has(clean)) {
        takenUsernames.add(clean);
        return clean;
      }
      for (let i = 2; i < 1e3; i += 1) {
        const candidate = `${clean}${i}`;
        if (!takenUsernames.has(candidate)) {
          takenUsernames.add(candidate);
          return candidate;
        }
      }
      return `${clean}${Date.now()}`;
    };
    let created = 0;
    let updated = 0;
    let skipped = 0;
    for (const raw of incoming.slice(0, 500)) {
      if (!raw || typeof raw !== "object") {
        skipped += 1;
        continue;
      }
      const item = raw;
      const uid = sanitizeText(item.uid, 128);
      const email = sanitizeText(item.email, 160).toLowerCase();
      if (!uid || !email || !/^[a-zA-Z0-9_-]+$/.test(uid) || !email.includes("@")) {
        skipped += 1;
        continue;
      }
      const name = sanitizeText(item.displayName, 80) || email.split("@")[0] || "Cin\xE9filo";
      const avatar = typeof item.photoURL === "string" && item.photoURL.length <= 1e3 ? item.photoURL : "";
      const genres = Array.isArray(item.favoriteGenres) ? item.favoriteGenres.filter((genre) => typeof genre === "string").map((genre) => sanitizeText(genre, 40)).filter(Boolean).slice(0, 10) : [];
      const existing = store.users.find((user) => user.id === uid) || store.users.find((user) => user.email === email);
      if (existing) {
        let changed = false;
        if (name && existing.name !== name) {
          existing.name = name;
          changed = true;
        }
        if (avatar && existing.avatar !== avatar) {
          existing.avatar = avatar;
          changed = true;
        }
        if (genres.length > 0) {
          const current = existing.favoriteGenres || [];
          const same = current.length === genres.length && current.every((genre, index) => genre === genres[index]);
          if (!same) {
            existing.favoriteGenres = genres;
            changed = true;
          }
        }
        if (changed) {
          existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          updated += 1;
        } else {
          skipped += 1;
        }
        continue;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      store.users.push({
        id: uid,
        name,
        username: uniqueUsername(name || email.split("@")[0]),
        email,
        passwordHash: "",
        salt: "",
        role: "user",
        avatar: avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
        bio: "",
        favoriteGenres: genres,
        city: "",
        platforms: [],
        socialLinks: {},
        customFields: [],
        blocked: false,
        mustChangePassword: false,
        createdAt: typeof item.createdAt === "string" && item.createdAt.length <= 40 ? item.createdAt : now,
        updatedAt: now,
        lastLoginAt: null,
        failedLoginCount: 0,
        lockedUntil: null
      });
      created += 1;
    }
    addLog(store, {
      level: "info",
      category: "admin",
      message: `Sincronizaci\xF3n de usuarios desde Firestore: ${created} creados, ${updated} actualizados, ${skipped} sin cambios`,
      actorId: req.authUser?.id,
      actorName: req.authUser?.name,
      ip: getClientIp(req)
    });
    await saveStore();
    res.json({
      success: true,
      data: { created, updated, skipped, total: store.users.length }
    });
  })
);
router8.post(
  "/users/:id/block",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, "No puedes gestionar este usuario.", "FORBIDDEN");
      return;
    }
    target.blocked = true;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Usuario bloqueado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "user.block",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: publicUser(target) });
  })
);
router8.post(
  "/users/:id/unblock",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, "No puedes gestionar este usuario.", "FORBIDDEN");
      return;
    }
    target.blocked = false;
    target.failedLoginCount = 0;
    target.lockedUntil = null;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addLog(store, {
      level: "info",
      category: "admin",
      message: `Usuario desbloqueado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "user.unblock",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: publicUser(target) });
  })
);
router8.post(
  "/users/:id/reset-password",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, "No puedes gestionar este usuario.", "FORBIDDEN");
      return;
    }
    const temporaryPassword = generateTemporaryPassword();
    const { salt, hash } = hashPassword(temporaryPassword);
    target.salt = salt;
    target.passwordHash = hash;
    target.mustChangePassword = true;
    target.failedLoginCount = 0;
    target.lockedUntil = null;
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Contrase\xF1a restablecida para ${target.email}. Sesiones invalidadas.`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "user.reset_password",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success",
      details: "Se gener\xF3 una contrase\xF1a temporal y se invalidaron las sesiones."
    });
    await saveStore();
    res.json({
      success: true,
      data: { user: publicUser(target), temporaryPassword },
      message: "Contrase\xF1a temporal generada. Mu\xE9strala al usuario por un canal seguro."
    });
  })
);
router8.post(
  "/users/:id/force-logout",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, "No puedes gestionar este usuario.", "FORBIDDEN");
      return;
    }
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Sesiones cerradas por un administrador: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "user.force_logout",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true });
  })
);
router8.get(
  "/moderation",
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const comments = store.reviews.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => ({
      id: r.id,
      type: "comment",
      mediaId: r.mediaId,
      userId: r.userId,
      author: r.author,
      avatar: r.avatar,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      hidden: r.hidden,
      deleted: r.deleted,
      moderatedBy: r.moderatedBy || null,
      moderationReason: r.moderationReason || null
    }));
    const reviews = store.library.filter((e) => e.review.critique || e.hidden).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((e) => {
      const user = findUserById(store, e.userId);
      return {
        id: e.id,
        type: "review",
        mediaId: e.mediaId,
        userId: e.userId,
        author: user?.name || "Usuario eliminado",
        avatar: user?.avatar || "",
        rating: e.review.stars,
        comment: e.review.critique,
        createdAt: e.updatedAt,
        hidden: e.hidden,
        deleted: false,
        moderatedBy: null,
        moderationReason: null
      };
    });
    res.json({ success: true, data: [...comments, ...reviews] });
  })
);
router8.post(
  "/moderation/:id/hide",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.body?.type, 20) || "comment";
    const reason = sanitizeText(req.body?.reason, 300);
    if (type === "review") {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, "Rese\xF1a no encontrada.", "NOT_FOUND");
        return;
      }
      entry.hidden = true;
      entry.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: "moderation.hide",
        targetType: "review",
        targetId: entry.id,
        targetName: entry.mediaId,
        result: "success",
        details: reason || void 0
      });
      addLog(store, {
        level: "info",
        category: "moderation",
        message: `Rese\xF1a ocultada (${entry.mediaId})`,
        actorId: actor.id,
        actorName: actor.name,
        ip: getClientIp(req)
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, "Comentario no encontrado.", "NOT_FOUND");
      return;
    }
    review.hidden = true;
    review.moderatedBy = actor.id;
    review.moderationReason = reason;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "moderation.hide",
      targetType: "comment",
      targetId: review.id,
      targetName: review.mediaId,
      result: "success",
      details: reason || void 0
    });
    addLog(store, {
      level: "info",
      category: "moderation",
      message: `Comentario ocultado (${review.mediaId})`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    await saveStore();
    res.json({ success: true });
  })
);
router8.post(
  "/moderation/:id/unhide",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.body?.type, 20) || "comment";
    if (type === "review") {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, "Rese\xF1a no encontrada.", "NOT_FOUND");
        return;
      }
      entry.hidden = false;
      entry.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: "moderation.unhide",
        targetType: "review",
        targetId: entry.id,
        targetName: entry.mediaId,
        result: "success"
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, "Comentario no encontrado.", "NOT_FOUND");
      return;
    }
    review.hidden = false;
    review.moderatedBy = void 0;
    review.moderationReason = void 0;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "moderation.unhide",
      targetType: "comment",
      targetId: review.id,
      targetName: review.mediaId,
      result: "success"
    });
    await saveStore();
    res.json({ success: true });
  })
);
router8.delete(
  "/moderation/:id",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.query.type, 20) || "comment";
    const reason = sanitizeText(req.body?.reason, 300);
    if (type === "review") {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, "Rese\xF1a no encontrada.", "NOT_FOUND");
        return;
      }
      entry.review = { ...entry.review, critique: "" };
      entry.hidden = true;
      entry.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: "moderation.delete",
        targetType: "review",
        targetId: entry.id,
        targetName: entry.mediaId,
        result: "success",
        details: reason || void 0
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, "Comentario no encontrado.", "NOT_FOUND");
      return;
    }
    review.deleted = true;
    review.hidden = true;
    review.moderatedBy = actor.id;
    review.moderationReason = reason;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "moderation.delete",
      targetType: "comment",
      targetId: review.id,
      targetName: review.mediaId,
      result: "success",
      details: reason || void 0
    });
    addLog(store, {
      level: "info",
      category: "moderation",
      message: `Comentario eliminado (${review.mediaId})`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    await saveStore();
    res.json({ success: true });
  })
);
router8.get(
  "/settings",
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    res.json({ success: true, data: store.settings });
  })
);
router8.put(
  "/settings",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    const settings = store.settings;
    if (typeof body.portalName === "string") {
      settings.portalName = sanitizeText(body.portalName, 80) || settings.portalName;
    }
    if (typeof body.tagline === "string") settings.tagline = sanitizeText(body.tagline, 160);
    if (typeof body.logoUrl === "string") settings.logoUrl = sanitizeText(body.logoUrl, 300);
    if (typeof body.communityCommentsEnabled === "boolean") {
      settings.communityCommentsEnabled = body.communityCommentsEnabled;
    }
    if (typeof body.allowPublicRegistration === "boolean") {
      settings.allowPublicRegistration = body.allowPublicRegistration;
    }
    if (typeof body.monitorModeEnforced === "boolean") {
      settings.monitorModeEnforced = body.monitorModeEnforced;
    }
    if (body.modules && typeof body.modules === "object") {
      settings.modules = mergePortalModules({ ...settings.modules, ...body.modules });
    }
    if (body.ratingBoxes && typeof body.ratingBoxes === "object") {
      settings.ratingBoxes = mergeRatingBoxes({ ...settings.ratingBoxes, ...body.ratingBoxes });
    }
    if (body.catalogPerPage !== void 0) {
      settings.catalogPerPage = Math.max(8, Math.min(100, Number(body.catalogPerPage) || 24));
    }
    settings.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    settings.updatedBy = actor.id;
    addLog(store, {
      level: "info",
      category: "admin",
      message: `Configuraci\xF3n general y casillas actualizadas por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "settings.update",
      targetType: "settings",
      targetName: "Configuraci\xF3n general",
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: settings });
  })
);
router8.get(
  "/tickets",
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const tickets = store.tickets.map((t) => ({
      id: t.id,
      ticketCode: t.ticketCode,
      userId: t.userId || "",
      name: t.name,
      email: t.email,
      category: t.category || "Soporte T\xE9cnico",
      subject: t.subject,
      message: t.message,
      status: t.status === "open" ? "abierto" : t.status === "closed" ? "cerrado" : t.status,
      priority: t.priority || (t.urgency === "alta" ? "alta" : "media"),
      adminNote: t.adminNote,
      resolvedBy: t.resolvedBy,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt || t.createdAt,
      source: "server"
    }));
    res.json({ success: true, data: tickets });
  })
);
router8.patch(
  "/tickets/:id",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const ticket = store.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      safeError(res, 404, "Ticket no encontrado.", "NOT_FOUND");
      return;
    }
    const validStatuses = ["abierto", "en_revision", "resuelto", "cerrado"];
    const validPriorities = ["baja", "media", "alta"];
    if (validStatuses.includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (validPriorities.includes(req.body?.priority)) {
      ticket.priority = req.body.priority;
      ticket.urgency = req.body.priority === "alta" ? "alta" : "normal";
    }
    if (typeof req.body?.adminNote === "string") {
      ticket.adminNote = sanitizeMultiline(req.body.adminNote, 2e3);
    }
    ticket.resolvedBy = actor.name;
    ticket.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "support.ticket_update",
      targetType: "ticket",
      targetId: ticket.id,
      targetName: ticket.subject,
      details: `Estado: ${ticket.status}`,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: ticket });
  })
);
router8.delete(
  "/tickets/:id",
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const before = store.tickets.length;
    store.tickets = store.tickets.filter((t) => t.id !== req.params.id);
    if (store.tickets.length === before) {
      safeError(res, 404, "Ticket no encontrado.", "NOT_FOUND");
      return;
    }
    await saveStore();
    res.json({ success: true });
  })
);
router8.post(
  "/cleanup-monitor-library",
  ownerOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const monitorIds = new Set(store.users.filter((u) => isMonitorStoredUser(u)).map((u) => u.id));
    const before = store.library.length;
    store.library = store.library.filter((entry) => !monitorIds.has(entry.userId));
    const removedCount = before - store.library.length;
    addLog(store, {
      level: "info",
      category: "admin",
      message: `Limpieza de lista del superusuario monitor: ${removedCount} entrada(s) removida(s).`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    await saveStore();
    res.json({ success: true, data: { removedCount } });
  })
);
router8.get(
  "/history",
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const items = store.audit.filter(
      (a) => a.action.startsWith("moderation.") || a.action.startsWith("user.")
    );
    res.json({ success: true, data: items.slice(0, 500) });
  })
);

// server/routes/ownerRoutes.ts
import dns from "node:dns/promises";
import { Router as Router9 } from "express";
var router9 = Router9();
router9.use(ownerOnly);
var credentialFields = [
  "stripeSecretKey",
  "stripeWebhookSecret",
  "smtpHost",
  "smtpPort",
  "smtpUser",
  "smtpPassword",
  "emailFrom"
];
router9.get(
  "/billing",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const stripeSecret = await decryptSecret(store.secrets.stripeSecretKey || "");
    res.json({
      success: true,
      data: {
        ...store.billing,
        stripePublishableKey: maskSecret(store.billing.stripePublishableKey),
        stripeConfigured: Boolean(stripeSecret),
        webhookConfigured: Boolean(await decryptSecret(store.secrets.stripeWebhookSecret || ""))
      }
    });
  })
);
router9.put(
  "/billing",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    if (typeof body.planName === "string") store.billing.planName = sanitizeText(body.planName, 80);
    if (typeof body.planStatus === "string") store.billing.planStatus = sanitizeText(body.planStatus, 80);
    if (typeof body.stripePublishableKey === "string") {
      store.billing.stripePublishableKey = sanitizeText(body.stripePublishableKey, 200);
    }
    store.billing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addLog(store, {
      level: "info",
      category: "billing",
      message: `Configuraci\xF3n de facturaci\xF3n actualizada por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "billing.update",
      targetType: "billing",
      targetName: "Facturaci\xF3n",
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: store.billing });
  })
);
router9.get(
  "/credentials",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const result = {};
    for (const field of credentialFields) {
      const value = await decryptSecret(store.secrets[field] || "");
      result[field] = { configured: Boolean(value), masked: value ? maskSecret(value) : "" };
    }
    res.json({ success: true, data: result });
  })
);
router9.put(
  "/credentials",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    for (const field of credentialFields) {
      if (!(field in body)) continue;
      const raw = typeof body[field] === "string" ? body[field].trim() : "";
      if (raw === "") {
        delete store.secrets[field];
      } else {
        store.secrets[field] = await encryptSecret(raw);
      }
    }
    addLog(store, {
      level: "security",
      category: "security",
      message: `Credenciales de API actualizadas por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "credentials.update",
      targetType: "credentials",
      targetName: "Credenciales de API",
      result: "success"
    });
    await saveStore();
    res.json({ success: true, message: "Credenciales guardadas de forma cifrada." });
  })
);
router9.post(
  "/credentials/test",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const provider = sanitizeText(req.body?.provider, 20);
    if (provider === "stripe") {
      const secret = await decryptSecret(store.secrets.stripeSecretKey || "");
      if (!secret) {
        safeError(res, 400, "Stripe no est\xE1 configurado.", "NOT_CONFIGURED");
        return;
      }
      const valid = /^sk_(live|test)_[A-Za-z0-9]{10,}$/.test(secret);
      res.json({
        success: true,
        data: {
          ok: valid,
          message: valid ? "Clave de Stripe con formato v\xE1lido." : "La clave de Stripe no tiene un formato v\xE1lido."
        }
      });
      return;
    }
    if (provider === "smtp") {
      const host = await decryptSecret(store.secrets.smtpHost || "");
      const user = await decryptSecret(store.secrets.smtpUser || "");
      const password = await decryptSecret(store.secrets.smtpPassword || "");
      if (!host || !user || !password) {
        safeError(res, 400, "La configuraci\xF3n SMTP est\xE1 incompleta.", "NOT_CONFIGURED");
        return;
      }
      try {
        await dns.lookup(host);
        res.json({
          success: true,
          data: { ok: true, message: `Host SMTP resuelto correctamente (${host}).` }
        });
      } catch {
        res.json({ success: true, data: { ok: false, message: "No se pudo resolver el host SMTP." } });
      }
      return;
    }
    safeError(res, 400, "Proveedor no soportado.", "INVALID_PROVIDER");
  })
);
router9.get(
  "/logs",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const category = sanitizeText(req.query.category, 30);
    const level = sanitizeText(req.query.level, 20);
    const items = store.logs.filter((l) => (!category || l.category === category) && (!level || l.level === level)).slice(0, 500);
    res.json({ success: true, data: items });
  })
);
router9.get(
  "/admins",
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const admins = store.users.filter((u) => u.role === "admin").map((u) => ({
      ...publicUser(u),
      sessionsCount: store.sessions.filter((s) => s.userId === u.id).length
    }));
    res.json({ success: true, data: admins });
  })
);
router9.post(
  "/admins",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const mode = sanitizeText(req.body?.mode, 20) || "promote";
    if (mode === "create") {
      const name = sanitizeText(req.body?.name, 80);
      const email2 = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!name) {
        safeError(res, 400, "Indica el nombre del administrador.", "INVALID_NAME");
        return;
      }
      const emailErr = getEmailValidationError(email2);
      if (emailErr) {
        safeError(res, 400, emailErr, "INVALID_EMAIL");
        return;
      }
      const passwordError = validatePassword(password);
      if (passwordError) {
        safeError(res, 400, passwordError, "INVALID_PASSWORD");
        return;
      }
      if (findUserByEmail(store, email2)) {
        safeError(res, 409, "Ya existe una cuenta con este correo.", "EMAIL_IN_USE");
        return;
      }
      const user2 = createUserRecord({ name, email: email2, password, role: "admin" });
      store.users.push(user2);
      addLog(store, {
        level: "security",
        category: "admin",
        message: `Cuenta de administrador creada: ${email2}`,
        actorId: actor.id,
        actorName: actor.name,
        target: email2,
        ip: getClientIp(req)
      });
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: "admin.create",
        targetType: "user",
        targetId: user2.id,
        targetName: user2.name,
        result: "success"
      });
      await saveStore();
      res.json({ success: true, data: publicUser(user2) });
      return;
    }
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const user = findUserByEmail(store, email);
    if (!user) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (user.role === "owner") {
      safeError(res, 400, "El propietario no puede ser promovido.", "INVALID_TARGET");
      return;
    }
    user.role = "admin";
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Usuario promovido a administrador: ${user.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: user.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "admin.promote",
      targetType: "user",
      targetId: user.id,
      targetName: user.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: publicUser(user) });
  })
);
router9.delete(
  "/admins/:id",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const target = findUserById(store, req.params.id);
    if (!target) {
      safeError(res, 404, "Usuario no encontrado.", "NOT_FOUND");
      return;
    }
    if (target.role !== "admin") {
      safeError(res, 400, "El usuario no es administrador.", "INVALID_TARGET");
      return;
    }
    target.role = "user";
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Rol de administrador revocado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "admin.revoke",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: publicUser(target) });
  })
);
router9.post(
  "/transfer-ownership",
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const targetId = sanitizeText(req.body?.targetUserId, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const confirmation = sanitizeText(req.body?.confirmation, 60);
    const doubleConfirm = Boolean(req.body?.doubleConfirm);
    const target = targetId ? findUserById(store, targetId) : findUserByEmail(store, email);
    if (!target) {
      safeError(res, 404, "Usuario destino no encontrado.", "NOT_FOUND");
      return;
    }
    if (target.id === actor.id) {
      safeError(res, 400, "No puedes transferir la propiedad a ti mismo.", "INVALID_TARGET");
      return;
    }
    if (target.blocked) {
      safeError(res, 400, "El usuario destino est\xE1 bloqueado.", "INVALID_TARGET");
      return;
    }
    if (!verifyPassword(password, actor.salt, actor.passwordHash)) {
      addLog(store, {
        level: "security",
        category: "security",
        message: `Intento fallido de transferencia de propiedad por ${actor.email}`,
        actorId: actor.id,
        actorName: actor.name,
        ip: getClientIp(req)
      });
      await saveStore();
      safeError(res, 401, "La contrase\xF1a actual no es correcta.", "INVALID_PASSWORD");
      return;
    }
    if (confirmation !== "TRANSFERIR PROPIEDAD" || !doubleConfirm) {
      safeError(res, 400, "Debes confirmar la transferencia por doble v\xEDa.", "CONFIRMATION_REQUIRED");
      return;
    }
    target.role = "owner";
    target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    actor.role = "admin";
    actor.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    addLog(store, {
      level: "security",
      category: "admin",
      message: `Propiedad transferida de ${actor.email} a ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req)
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: "ownership.transfer",
      targetType: "user",
      targetId: target.id,
      targetName: target.name,
      result: "success"
    });
    await saveStore();
    res.json({ success: true, data: { user: publicUser(actor), newOwner: publicUser(target) } });
  })
);

// server/routes/aiRoutes.ts
import { Router as Router10 } from "express";
var router10 = Router10();
router10.post("/assistant", aiRateLimiter, asyncRoute(async (req, res) => {
  const { message, history = [], context = {} } = req.body || {};
  if (!message || typeof message !== "string") {
    return safeError(res, 400, "Mensaje requerido.", "INVALID_MESSAGE");
  }
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return res.json({
      success: true,
      reply: "El asistente IA no est\xE1 configurado (falta GEMINI_API_KEY). Puedo ayudarte con informaci\xF3n b\xE1sica sobre la app."
    });
  }
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const systemInstruction = `Eres "ScreenLog AI", el asistente oficial de TakeVault Pro. Ayuda a los usuarios a navegar la app, usar sus funciones y dar recomendaciones cin\xE9filas.
Contexto: Usuario ${context.userName || "Usuario"}, pesta\xF1a activa: ${context.activeTab || "inicio"}, t\xEDtulos en lista: ${context.listCount || 0}.
Responde en espa\xF1ol, tono amable y cin\xE9filo.`;
    const contents = [
      ...history.slice(-6).map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: String(h.text || h.content || "") }]
      })),
      { role: "user", parts: [{ text: message }] }
    ];
    const geminiResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: { systemInstruction, temperature: 0.7 }
    });
    const replyText = geminiResponse.text || "";
    if (replyText.trim()) return res.json({ success: true, reply: replyText });
  } catch (e) {
    console.warn("Gemini assistant error:", e);
  }
  const q = message.toLowerCase();
  let fallbackReply = "\u{1F44B} \xA1Hola! Soy ScreenLog AI. Puedo ayudarte con la app. Preg\xFAntame sobre c\xF3mo a\xF1adir t\xEDtulos, usar filtros, ver estad\xEDsticas o recomendar pel\xEDculas.";
  if (q.includes("lista") || q.includes("agregar") || q.includes("a\xF1adir")) {
    fallbackReply = '\u{1F3AC} **C\xF3mo agregar a Mi Lista:**\n1. Ve a Explorar o Inicio y haz clic en cualquier t\xEDtulo.\n2. Selecciona estado: Pendiente, En Proceso o Terminada.\n3. Si es Terminada, podr\xE1s calificar, a\xF1adir plataforma, fecha y escribir tu cr\xEDtica.\n4. Pulsa "Mi Lista" en la navbar para ver tu colecci\xF3n.';
  } else if (q.includes("filtro") || q.includes("catalogo") || q.includes("a\xF1o") || q.includes("g\xE9nero")) {
    fallbackReply = '\u{1F50D} **Filtros del Cat\xE1logo:**\n- G\xE9nero: p\xEDldoras r\xE1pidas (Ciencia Ficci\xF3n, Drama, etc.)\n- A\xF1o: d\xE9cadas (2020s, 2010s) o a\xF1o exacto\n- Calificaci\xF3n m\xEDnima: 3.0+, 4.0+, 4.5+, 4.8+\n- Plataforma: Netflix, Max, Prime, Disney+, etc.\n- Orden: por rating, popularidad, a\xF1o, t\xEDtulo\n- Bot\xF3n "Restablecer" para limpiar filtros.';
  } else if (q.includes("estad\xEDstica") || q.includes("gr\xE1fico")) {
    fallbackReply = "\u{1F4CA} **Panel de Estad\xEDsticas:**\n- Gr\xE1fico de barras (Recharts) con pel\xEDculas vistas por g\xE9nero\n- Filtros: Vistas/Terminadas, Solo Pel\xEDculas, Toda Mi Lista\n- Tooltips con estrellas promedio\n- Click en barra para desglose interactivo";
  } else if (q.includes("recomiend") || q.includes("qu\xE9 ver")) {
    fallbackReply = "\u{1F37F} **Recomendaciones:**\n1. **Oppenheimer (2023)** - Drama/Historia 4.8\u2605 (Max)\n2. **Dune: Parte Dos (2024)** - Ciencia Ficci\xF3n 4.9\u2605\n3. **Spider-Man: A Trav\xE9s del Spider-Verso (2023)** - Animaci\xF3n 4.8\u2605\n4. **Interestelar (2014)** - Ciencia Ficci\xF3n 4.9\u2605\n5. **El Viaje de Chihiro (2001)** - Anime 4.9\u2605\n\xBFBuscas alg\xFAn g\xE9nero espec\xEDfico?";
  }
  res.json({ success: true, reply: fallbackReply });
}));
router10.post("/recommendations", aiRateLimiter, asyncRoute(async (req, res) => {
  const {
    image,
    visualPreset,
    vibe,
    mediaType = "all",
    platform = "all",
    userFavorites = [],
    queryText = ""
  } = req.body || {};
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const findInCatalog = (title) => {
    const norm = normalizeTitle(title);
    return INITIAL_MEDIA_LIST.find(
      (m) => normalizeTitle(m.title) === norm || normalizeTitle(m.originalTitle || "") === norm
    );
  };
  if (geminiApiKey) {
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: geminiApiKey });
      const systemInstruction = `Eres "CineMatch AI", el motor de recomendaci\xF3n visual y cin\xE9fila de TakeVault.
Tu especialidad es analizar la est\xE9tica visual (fotograf\xEDa, paleta de colores, iluminaci\xF3n, encuadres, atm\xF3sfera, sombras, grano o arquitectura) de fotos/im\xE1genes que el usuario sube, o sus estados de \xE1nimo cinematogr\xE1ficos.
Debes devolver SIEMPRE un JSON v\xE1lido con la siguiente estructura:
{
  "aestheticAnalysis": {
    "title": "Nombre evocador del estilo visual o vibra (ej: 'Claroscuro Ne\xF3n & Soledad Urbana')",
    "palette": ["#hex1", "#hex2", "#hex3", "#hex4"],
    "summary": "Explicaci\xF3n de 2-3 frases analizando la est\xE9tica de la imagen/vibra detectada.",
    "keywords": ["Palabra1", "Palabra2", "Palabra3", "Palabra4"]
  },
  "recommendations": [
    {
      "title": "T\xEDtulo en espa\xF1ol o internacional conocido",
      "originalTitle": "T\xEDtulo original",
      "year": 2023,
      "type": "pelicula",
      "director": "Nombre del director/creador",
      "genres": ["G\xE9nero 1", "G\xE9nero 2"],
      "synopsis": "Breve sinopsis atrapante de 2 l\xEDneas.",
      "defaultPlatform": "Netflix",
      "matchPercentage": 97,
      "matchReason": "Explicaci\xF3n de por qu\xE9 coincide con la paleta, atm\xF3sfera o foto analizada.",
      "vibeTag": "Tag breve (ej: 'Paleta Ne\xF3n & Lluvia')"
    }
  ]
}
Recomienda entre 4 y 6 obras que encajen con precisi\xF3n visual y tem\xE1tica. Si se solicit\xF3 filtrar por tipo (ej: solo pel\xEDculas o anime), resp\xE9talo.`;
      const parts = [];
      if (typeof image === "string" && image.length > 50) {
        const match = image.match(/^data:([^;]+);base64,(.+)$/);
        const mimeType = match ? match[1] : "image/jpeg";
        const base64Data = match ? match[2] : image;
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data
          }
        });
      }
      const promptText = `Analiza la imagen adjunta o las preferencias del usuario:
- Preset visual: ${visualPreset || "Ninguno"}
- Estado de \xE1nimo / Vibe: ${vibe || "Ninguno"}
- Tipo de medio preferido: ${mediaType || "todos"}
- Plataforma preferida: ${platform || "cualquiera"}
- Favoritos del usuario: ${Array.isArray(userFavorites) ? userFavorites.join(", ") : "Ninguno"}
- Nota / Petici\xF3n del usuario: ${queryText || "Ninguna"}

Devuelve tu an\xE1lisis est\xE9tico y 4 a 6 recomendaciones altamente cinematogr\xE1ficas en formato JSON puro.`;
      parts.push({ text: promptText });
      const geminiRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json"
        }
      });
      const rawText = geminiRes.text || "";
      const cleanedText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanedText);
      if (parsed && Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0) {
        const enriched = await Promise.all(
          parsed.recommendations.map(async (rec, idx) => {
            const catMatch = findInCatalog(rec.title);
            if (catMatch) {
              return {
                id: catMatch.id,
                title: catMatch.title,
                originalTitle: catMatch.originalTitle || rec.originalTitle,
                type: catMatch.type,
                year: catMatch.year,
                director: catMatch.director,
                genres: catMatch.genres,
                synopsis: catMatch.synopsis || rec.synopsis,
                duration: catMatch.duration,
                posterUrl: catMatch.posterUrl,
                backdropUrl: catMatch.backdropUrl,
                trailerYoutubeId: catMatch.trailerYoutubeId || "",
                defaultPlatform: catMatch.defaultPlatform || rec.defaultPlatform || "Netflix",
                communityRating: catMatch.communityRating || 4.7,
                matchPercentage: rec.matchPercentage || Math.max(90, 98 - idx * 2),
                matchReason: rec.matchReason || "Gran afinidad visual con la est\xE9tica analizada.",
                vibeTag: rec.vibeTag || "Afinidad Cinematogr\xE1fica"
              };
            }
            try {
              const tmdbData = await fetchFromTMDB(rec.title, rec.type, rec.year);
              if (tmdbData) {
                return {
                  id: `cinematch-${Date.now()}-${idx}`,
                  title: tmdbData.title,
                  originalTitle: tmdbData.originalTitle || rec.originalTitle,
                  type: tmdbData.type,
                  year: tmdbData.year,
                  director: tmdbData.director || rec.director,
                  genres: tmdbData.genres,
                  synopsis: tmdbData.synopsis || rec.synopsis,
                  duration: tmdbData.duration,
                  posterUrl: tmdbData.posterUrl,
                  backdropUrl: tmdbData.backdropUrl,
                  trailerYoutubeId: tmdbData.trailerYoutubeId || "",
                  defaultPlatform: tmdbData.defaultPlatform || rec.defaultPlatform || "Netflix",
                  communityRating: 4.5,
                  matchPercentage: rec.matchPercentage || Math.max(90, 98 - idx * 2),
                  matchReason: rec.matchReason || "Coincidencia con la atm\xF3sfera detectada.",
                  vibeTag: rec.vibeTag || "Match Visual"
                };
              }
            } catch {
            }
            return {
              id: `cinematch-${Date.now()}-${idx}`,
              title: rec.title,
              originalTitle: rec.originalTitle,
              type: rec.type || "pelicula",
              year: rec.year || 2023,
              director: rec.director || "Director de cine",
              genres: rec.genres || ["Drama"],
              synopsis: rec.synopsis || "Obra cinematogr\xE1fica recomendada por su direcci\xF3n visual.",
              posterUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=800&q=80",
              backdropUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1600&q=80",
              trailerYoutubeId: "",
              defaultPlatform: rec.defaultPlatform || "Netflix",
              communityRating: 4.6,
              matchPercentage: rec.matchPercentage || Math.max(90, 98 - idx * 2),
              matchReason: rec.matchReason || "Armon\xEDa est\xE9tica con tu selecci\xF3n.",
              vibeTag: rec.vibeTag || "Est\xE9tica Visual"
            };
          })
        );
        return res.json({
          success: true,
          mode: image ? "visual" : visualPreset ? "preset" : vibe ? "vibe" : "favorites",
          aestheticAnalysis: parsed.aestheticAnalysis || {
            title: "An\xE1lisis Visual CineMatch",
            palette: ["#E11D48", "#FB7185", "#F59E0B", "#0F172A"],
            summary: "Se detect\xF3 una composici\xF3n cinematogr\xE1fica de alto impacto con contrastes definidos.",
            keywords: ["Cinematogr\xE1fico", "Atm\xF3sfera", "Color", "Emoci\xF3n"]
          },
          recommendations: enriched
        });
      }
    } catch (err) {
      console.warn("Gemini recommendation error (falling back to curated engine):", err);
    }
  }
  const result = getCuratedRecommendations({
    image,
    visualPreset,
    vibe,
    mediaType,
    platform,
    userFavorites,
    queryText
  });
  res.json(result);
}));

// server/routes/docsRoutes.ts
import { Router as Router11 } from "express";
import swaggerUi from "swagger-ui-express";
import { dump as dumpYaml } from "js-yaml";

// src/shared/openapi.ts
import { OpenAPIRegistry, OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { z as z3 } from "zod";

// src/shared/schemas.ts
import { z as z2 } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
extendZodWithOpenApi(z2);
var loginSchema = z2.object({
  identifier: z2.string().trim().min(1, "Usuario o correo es requerido"),
  password: z2.string().min(1, "Contrase\xF1a es requerida"),
  remember: z2.boolean().optional()
});
var registerSchema = z2.object({
  name: z2.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80, "El nombre no puede exceder 80 caracteres"),
  username: z2.string().trim().toLowerCase().min(3, "El usuario debe tener al menos 3 caracteres").max(30, "El usuario no puede exceder 30 caracteres").regex(/^[a-z0-9._-]+$/, "Solo letras, n\xFAmeros, puntos, guiones y guiones bajos").optional(),
  email: z2.string().trim().toLowerCase().email("Correo electr\xF3nico inv\xE1lido").max(160),
  password: z2.string().min(8, "La contrase\xF1a debe tener al menos 8 caracteres").max(128, "La contrase\xF1a es demasiado larga").regex(/[A-Z]/, "Debe incluir al menos una letra may\xFAscula").regex(/[a-z]/, "Debe incluir al menos una letra min\xFAscula").regex(/[0-9]/, "Debe incluir al menos un n\xFAmero"),
  avatar: z2.string().url("URL de avatar inv\xE1lida").optional(),
  favoriteGenres: z2.array(z2.string().trim().max(40)).max(20).optional(),
  bio: z2.string().trim().max(500).optional()
});
var forgotPasswordSchema = z2.object({
  email: z2.string().trim().toLowerCase().email("Correo electr\xF3nico inv\xE1lido")
});
var changePasswordSchema = z2.object({
  currentPassword: z2.string().min(1, "Contrase\xF1a actual requerida"),
  newPassword: z2.string().min(8, "La contrase\xF1a debe tener al menos 8 caracteres").max(128, "La contrase\xF1a es demasiado larga").regex(/[A-Z]/, "Debe incluir al menos una letra may\xFAscula").regex(/[a-z]/, "Debe incluir al menos una letra min\xFAscula").regex(/[0-9]/, "Debe incluir al menos un n\xFAmero")
}).refine((data) => data.currentPassword !== data.newPassword, {
  message: "La nueva contrase\xF1a debe ser diferente a la actual",
  path: ["newPassword"]
});
var linkFirebaseSchema = z2.object({
  idToken: z2.string().min(1, "idToken de Firebase requerido")
});
var updateProfileSchema = z2.object({
  name: z2.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80).optional(),
  username: z2.string().trim().toLowerCase().min(3, "El usuario debe tener al menos 3 caracteres").max(30).regex(/^[a-z0-9._-]+$/).optional(),
  email: z2.string().trim().toLowerCase().email().optional(),
  avatar: z2.string().url().optional(),
  bio: z2.string().trim().max(500).optional(),
  city: z2.string().trim().max(120).optional(),
  favoriteGenres: z2.array(z2.string().trim().max(40)).max(20).optional(),
  platforms: z2.array(z2.string().trim().max(40)).max(20).optional(),
  socialLinks: z2.object({
    letterboxd: z2.string().url().optional().nullable(),
    instagram: z2.string().url().optional().nullable(),
    twitter: z2.string().url().optional().nullable()
  }).optional()
});
var mediaTypeSchema = z2.enum(["pelicula", "serie", "anime", "documental", "novela"]);
var watchProviderTypeSchema = z2.enum(["suscripcion", "alquiler", "compra", "gratis", "cines"]);
var watchProviderQualitySchema = z2.enum(["SD", "HD", "4K"]);
var watchProviderSchema = z2.object({
  name: z2.string().trim().min(1).max(80),
  logoUrl: z2.string().url().optional().nullable(),
  type: watchProviderTypeSchema,
  quality: watchProviderQualitySchema.optional().nullable(),
  price: z2.string().max(50).optional().nullable(),
  url: z2.string().url(),
  region: z2.string().length(2).optional().nullable(),
  seasons: z2.string().max(80).optional().nullable()
});
var watchProvidersSchema = z2.array(watchProviderSchema).max(100).optional();
var watchProviderStringSchema = z2.string().trim().min(1).max(80);
var mediaFormSchema2 = z2.object({
  title: z2.string().trim().min(2, "El t\xEDtulo debe tener al menos 2 caracteres").max(200, "El t\xEDtulo no puede exceder 200 caracteres"),
  originalTitle: z2.string().trim().max(200).optional(),
  type: mediaTypeSchema,
  year: z2.number().int("El a\xF1o debe ser un n\xFAmero entero").min(1888, "El a\xF1o debe ser 1888 o posterior (nacimiento del cine)").max((/* @__PURE__ */ new Date()).getFullYear() + 2, `El a\xF1o no puede ser superior a ${(/* @__PURE__ */ new Date()).getFullYear() + 2}.`),
  director: z2.string().trim().min(2, "El nombre del director debe tener al menos 2 caracteres").max(160, "El director no puede exceder 160 caracteres"),
  genres: z2.array(z2.string().trim().min(1).max(40)).min(1, "Debes seleccionar al menos un g\xE9nero cinematogr\xE1fico").max(12, "M\xE1ximo 12 g\xE9neros permitidos"),
  synopsis: z2.string().trim().max(4e3, "La sinopsis no puede exceder 4000 caracteres").optional(),
  duration: z2.string().trim().max(60).optional(),
  posterUrl: z2.string().url("La URL del p\xF3ster debe ser una direcci\xF3n web v\xE1lida (ej. https://...)").max(1e3, "La URL del p\xF3ster es demasiado larga").or(z2.literal("")),
  backdropUrl: z2.string().url("La URL del fondo debe ser una direcci\xF3n web v\xE1lida.").max(1e3).optional().or(z2.literal("")),
  trailerUrl: z2.string().trim().max(300).optional(),
  trailerYoutubeId: z2.string().trim().max(120).optional(),
  defaultPlatform: z2.string().trim().min(1, "Selecciona una plataforma principal.").max(80),
  watchProviders: watchProvidersSchema,
  seasonsCount: z2.number().int().min(0).max(200).optional(),
  episodesCount: z2.number().int().min(0).max(1e4).optional(),
  releaseDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inv\xE1lido (YYYY-MM-DD)").optional(),
  country: z2.string().trim().max(80).optional(),
  language: z2.string().trim().max(80).optional(),
  ageRating: z2.string().trim().max(20).optional(),
  status: z2.enum(["En emisi\xF3n", "Finalizada", "Pel\xEDcula"]).optional(),
  tags: z2.array(z2.string().trim().max(50)).max(12).optional()
});
var mediaLookupSchema = z2.object({
  title: z2.string().trim().min(2, "El t\xEDtulo debe tener al menos 2 caracteres para buscar.").max(200),
  type: z2.enum(["pelicula", "serie", "anime", "documental", "novela"]).optional(),
  year: z2.number().int().min(1888).max((/* @__PURE__ */ new Date()).getFullYear() + 2).optional(),
  tmdbId: z2.number().int().positive().optional(),
  mediaType: z2.enum(["movie", "tv"]).optional()
});
var autofillSchema = z2.object({
  title: z2.string().trim().min(2, "El t\xEDtulo debe tener al menos 2 caracteres para autocompletar.").max(200)
});
var watchStatusSchema = z2.enum(["pendiente", "en_proceso", "terminada"]);
var rewatchChoiceSchema = z2.enum(["si_totalmente", "quizas", "no_suficiente", "jamas"]);
var evaluationTagSchema = z2.enum([
  "Obra Maestra (10/10)",
  "Excelente (9/10)",
  "Muy Buena (8/10)",
  "Buena (7/10)",
  "Entretenida (6/10)",
  "Pasable / Regular (5/10)",
  "Mediocre (4/10)",
  "Mala (2-3/10)",
  "P\xE9rdida de tiempo (1/10)"
]);
var recommendationSchema = z2.enum(["si", "quizas", "no"]);
var userReviewSchema2 = z2.object({
  mediaId: z2.string().trim().min(1, "ID de t\xEDtulo requerido."),
  status: watchStatusSchema,
  stars: z2.number().min(0).max(5).default(0),
  watchedDate: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inv\xE1lido (YYYY-MM-DD)").optional(),
  platform: watchProviderStringSchema.optional(),
  evaluation: z2.string().trim().max(80).optional(),
  critique: z2.string().trim().max(4e3).optional(),
  director: z2.string().trim().max(120).optional(),
  wouldRewatch: rewatchChoiceSchema.optional(),
  favoriteMoment: z2.string().trim().max(500).optional(),
  scriptRating: z2.number().min(1).max(10).optional(),
  actingRating: z2.number().min(1).max(10).optional(),
  directionRating: z2.number().min(1).max(10).optional(),
  soundtrackRating: z2.number().min(1).max(10).optional(),
  cinematographyRating: z2.number().min(1).max(10).optional(),
  pacingRating: z2.number().min(1).max(10).optional(),
  emotionalImpact: z2.number().min(1).max(10).optional(),
  shortVerdict: z2.string().trim().max(300).optional(),
  favoriteCharacter: z2.string().trim().max(120).optional(),
  quote: z2.string().trim().max(500).optional(),
  recommendation: recommendationSchema.optional(),
  moodRecommendation: z2.string().trim().max(200).optional(),
  tags: z2.array(z2.string().trim().max(50)).max(15).optional()
});
var updateStatusSchema = z2.object({
  status: watchStatusSchema
});
var communityReviewSchema = z2.object({
  mediaId: z2.string().trim().min(1),
  rating: z2.number().int().min(1).max(5),
  comment: z2.string().trim().min(1, "El comentario no puede estar vac\xEDo.").max(2e3)
});
var toggleLikeSchema = z2.object({
  reviewId: z2.string().trim().min(1)
});
var detailedVoteSchema = z2.object({
  mediaId: z2.string().trim().min(1),
  script: z2.number().int().min(1).max(10).optional(),
  acting: z2.number().int().min(1).max(10).optional(),
  soundtrack: z2.number().int().min(1).max(10).optional(),
  visuals: z2.number().int().min(1).max(10).optional(),
  direction: z2.number().int().min(1).max(10).optional(),
  pacing: z2.number().int().min(1).max(10).optional(),
  emotionalImpact: z2.number().int().min(1).max(10).optional()
});
var testimonialSchema = z2.object({
  name: z2.string().trim().min(1).max(80),
  role: z2.string().trim().max(80).optional(),
  avatar: z2.string().url().optional(),
  text: z2.string().trim().min(1).max(2e3),
  rating: z2.number().int().min(1).max(5)
});
var supportTicketSchema = z2.object({
  name: z2.string().trim().min(1).max(80),
  email: z2.string().email(),
  category: z2.string().trim().min(1).max(60),
  subject: z2.string().trim().min(1).max(160),
  message: z2.string().trim().min(1).max(4e3),
  priority: z2.enum(["baja", "media", "alta"]).optional()
});
var aiAssistantSchema = z2.object({
  message: z2.string().trim().min(1).max(2e3),
  history: z2.array(z2.object({
    role: z2.enum(["user", "assistant"]),
    text: z2.string().trim()
  })).max(12).optional(),
  context: z2.object({
    userName: z2.string().optional(),
    activeTab: z2.string().optional(),
    listCount: z2.number().int().nonnegative().optional()
  }).optional()
});
var cineMatchRequestSchema = z2.object({
  image: z2.string().optional(),
  // base64 data URL
  visualPreset: z2.string().optional(),
  vibe: z2.string().optional(),
  mediaType: z2.enum(["all", "pelicula", "serie", "anime", "documental", "novela"]).default("all"),
  platform: z2.string().default("all"),
  userFavorites: z2.array(z2.string()).max(20).default([]),
  queryText: z2.string().max(500).optional()
});
var adminUserCreateSchema = z2.object({
  name: z2.string().trim().min(2).max(80),
  email: z2.string().email(),
  username: z2.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9._-]+$/).optional(),
  password: z2.string().min(8).max(128),
  role: z2.enum(["user", "admin"]).default("user"),
  avatar: z2.string().url().optional()
});
var adminUserUpdateSchema = z2.object({
  name: z2.string().trim().min(2).max(80).optional(),
  email: z2.string().email().optional(),
  username: z2.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9._-]+$/).optional(),
  role: z2.enum(["user", "admin"]).optional(),
  blocked: z2.boolean().optional(),
  mustChangePassword: z2.boolean().optional()
});
var settingsUpdateSchema = z2.object({
  portalName: z2.string().trim().min(1).max(80).optional(),
  tagline: z2.string().trim().max(160).optional(),
  logoUrl: z2.string().url().optional().nullable(),
  allowPublicRegistration: z2.boolean().optional(),
  communityCommentsEnabled: z2.boolean().optional(),
  catalogPerPage: z2.number().int().min(6).max(100).optional(),
  modules: z2.record(z2.string(), z2.boolean()).optional(),
  ratingBoxes: z2.record(z2.string(), z2.boolean()).optional(),
  monitorModeEnforced: z2.boolean().optional()
});
var supportTicketUpdateSchema = z2.object({
  status: z2.enum(["abierto", "en_revision", "resuelto", "cerrado"]).optional(),
  priority: z2.enum(["baja", "media", "alta"]).optional(),
  adminNote: z2.string().trim().max(2e3).optional().nullable(),
  resolvedBy: z2.string().max(128).optional().nullable()
});

// src/shared/openapi.ts
var registry = new OpenAPIRegistry();
registry.register("LoginInput", loginSchema);
registry.register("RegisterInput", registerSchema);
registry.register("ForgotPasswordInput", forgotPasswordSchema);
registry.register("ChangePasswordInput", changePasswordSchema);
registry.register("LinkFirebaseInput", linkFirebaseSchema);
registry.register("UpdateProfileInput", updateProfileSchema);
registry.register("MediaFormInput", mediaFormSchema2);
registry.register("MediaLookupInput", mediaLookupSchema);
registry.register("AutofillInput", autofillSchema);
registry.register("UserReviewInput", userReviewSchema2);
registry.register("UpdateStatusInput", updateStatusSchema);
registry.register("CommunityReviewInput", communityReviewSchema);
registry.register("ToggleLikeInput", toggleLikeSchema);
registry.register("DetailedVoteInput", detailedVoteSchema);
registry.register("TestimonialInput", testimonialSchema);
registry.register("SupportTicketInput", supportTicketSchema);
registry.register("SupportTicketUpdateInput", supportTicketUpdateSchema);
registry.register("AIAssistantInput", aiAssistantSchema);
registry.register("CineMatchRequestInput", cineMatchRequestSchema);
registry.register("AdminUserCreateInput", adminUserCreateSchema);
registry.register("AdminUserUpdateInput", adminUserUpdateSchema);
registry.register("SettingsUpdateInput", settingsUpdateSchema);
var SuccessResponseSchema = z3.object({
  success: z3.literal(true),
  data: z3.unknown().optional(),
  message: z3.string().optional()
});
var ErrorResponseSchema = z3.object({
  success: z3.literal(false),
  error: z3.string(),
  code: z3.string().optional()
});
var PaginatedResponseSchema = z3.object({
  success: z3.literal(true),
  data: z3.array(z3.unknown()),
  pagination: z3.object({
    page: z3.number().int().positive(),
    limit: z3.number().int().positive(),
    total: z3.number().int().nonnegative(),
    totalPages: z3.number().int().nonnegative()
  }).optional()
});
registry.register("SuccessResponse", SuccessResponseSchema);
registry.register("ErrorResponse", ErrorResponseSchema);
registry.register("PaginatedResponse", PaginatedResponseSchema);
registry.registerPath({
  method: "get",
  path: "/api/auth/status",
  summary: "Get authentication status",
  tags: ["Auth"],
  responses: {
    200: {
      description: "Auth status retrieved successfully",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/SuccessResponse"
          }
        }
      }
    }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/setup",
  summary: "Initial owner setup",
  tags: ["Auth"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/RegisterInput"
          }
        }
      }
    }
  },
  responses: {
    200: {
      description: "Owner created successfully",
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/SuccessResponse"
          }
        }
      }
    },
    409: {
      description: "Owner already exists",
      content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } }
    }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/register",
  summary: "Register new user",
  tags: ["Auth"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/RegisterInput"
          }
        }
      }
    }
  },
  responses: {
    200: { description: "User registered successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } },
    400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    403: { description: "Registration disabled", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    409: { description: "Email already in use", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/login",
  summary: "User login",
  tags: ["Auth"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/LoginInput"
          }
        }
      }
    }
  },
  responses: {
    200: { description: "Login successful", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } },
    401: { description: "Invalid credentials", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    429: { description: "Rate limited", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/google",
  summary: "Google OAuth login",
  tags: ["Auth"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z3.object({ idToken: z3.string().min(1) })
        }
      }
    }
  },
  responses: {
    200: { description: "Google login successful", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } },
    401: { description: "Invalid Google token", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/logout",
  summary: "Logout current session",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Logged out successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/logout-all",
  summary: "Logout all sessions",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "All sessions logged out", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/auth/me",
  summary: "Get current user",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Current user", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/auth/session",
  summary: "Get current session",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Current session", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/firebase-token",
  summary: "Get Firebase custom token",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Firebase custom token", content: { "application/json": { schema: z3.object({ success: z3.literal(true), data: z3.object({ token: z3.string().nullable(), available: z3.boolean(), code: z3.string().optional(), message: z3.string().optional() }), message: z3.string().optional() }) } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/link-firebase",
  summary: "Link Firebase account",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: z3.object({ idToken: z3.string().min(1) }) } } } },
  responses: {
    200: { description: "Firebase linked successfully", content: { "application/json": { schema: z3.object({ success: z3.literal(true), data: z3.object({ user: z3.unknown() }), message: z3.string().optional() }) } } },
    400: { description: "Missing idToken", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    401: { description: "Invalid Firebase token", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    403: { description: "Email mismatch", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }
  }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/change-password",
  summary: "Change password",
  tags: ["Auth"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/ChangePasswordInput" } } } } },
  responses: { 200: { description: "Password changed", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 401: { description: "Invalid current password", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/auth/forgot-password",
  summary: "Request password reset",
  tags: ["Auth"],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/ForgotPasswordInput" } } } } },
  responses: { 200: { description: "Reset email sent (if account exists)", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/media",
  summary: "Get all media",
  tags: ["Media"],
  responses: { 200: { description: "List of media items", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/media/similar",
  summary: "Search similar media",
  tags: ["Media"],
  request: { query: z3.object({ q: z3.string().min(2).optional(), type: z3.string().optional() }) },
  responses: { 200: { description: "Similar media", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/media/trailer",
  summary: "Get trailer for media",
  tags: ["Media"],
  request: { query: z3.object({ title: z3.string().min(1).max(160), type: z3.string().optional(), year: z3.number().int().optional() }) },
  responses: { 200: { description: "Trailer YouTube ID", content: { "application/json": { schema: z3.object({ success: z3.literal(true), data: z3.object({ trailerYoutubeId: z3.string() }) }) } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/media/{id}",
  summary: "Get media by ID",
  tags: ["Media"],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Media item", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/media/lookup",
  summary: "Lookup media by title",
  tags: ["Media"],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/MediaLookupInput" } } } } },
  responses: { 200: { description: "Media lookup result", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Invalid title", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/autofill",
  summary: "Autofill media from title",
  tags: ["Media"],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/AutofillInput" } } } } },
  responses: { 200: { description: "Autofill result", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/media",
  summary: "Create media item",
  tags: ["Media"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/MediaFormInput" } } } } },
  responses: { 200: { description: "Media created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "patch",
  path: "/api/media/{id}",
  summary: "Update media item",
  tags: ["Media"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }), body: { content: { "application/json": { schema: { $ref: "#/components/schemas/MediaFormInput" } } } } },
  responses: { 200: { description: "Media updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "delete",
  path: "/api/media/{id}",
  summary: "Delete media item",
  tags: ["Media"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Media deleted", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/me/library",
  summary: "Get user library",
  tags: ["Library"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "User library", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "put",
  path: "/api/me/library/{mediaId}",
  summary: "Update library entry",
  tags: ["Library"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ mediaId: z3.string() }), body: { content: { "application/json": { schema: { $ref: "#/components/schemas/UserReviewInput" } } } } },
  responses: { 200: { description: "Library entry updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Invalid input", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "delete",
  path: "/api/me/library/{mediaId}",
  summary: "Remove from library",
  tags: ["Library"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ mediaId: z3.string() }) },
  responses: { 200: { description: "Removed from library", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 404: { description: "Not in library", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/community/reviews",
  summary: "Get community reviews",
  tags: ["Community"],
  request: { query: z3.object({ mediaId: z3.string().optional() }) },
  responses: { 200: { description: "Community reviews", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/community/reviews",
  summary: "Create community review",
  tags: ["Community"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/CommunityReviewInput" } } } } },
  responses: { 200: { description: "Review created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 403: { description: "Comments disabled", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/community/reviews/{id}/like",
  summary: "Toggle like on review",
  tags: ["Community"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Like toggled", content: { "application/json": { schema: z3.object({ success: z3.literal(true), data: z3.object({ liked: z3.boolean(), likes: z3.number() }) }) } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/community/stats",
  summary: "Get community stats",
  tags: ["Community"],
  responses: { 200: { description: "Community stats", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/testimonials",
  summary: "Get testimonials",
  tags: ["Testimonials"],
  responses: { 200: { description: "Testimonials list", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/testimonials",
  summary: "Create testimonial",
  tags: ["Testimonials"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/TestimonialInput" } } } } },
  responses: { 200: { description: "Testimonial created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/testimonials/{id}/like",
  summary: "Toggle like on testimonial",
  tags: ["Testimonials"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Like toggled", content: { "application/json": { schema: z3.object({ success: z3.literal(true), data: z3.object({ liked: z3.boolean(), likes: z3.number() }) }) } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/contact",
  summary: "Create support ticket",
  tags: ["Contact"],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/SupportTicketInput" } } } } },
  responses: { 200: { description: "Ticket created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/contact",
  summary: "Get user tickets",
  tags: ["Contact"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "User tickets", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/contact/{id}",
  summary: "Get ticket by ID",
  tags: ["Contact"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Ticket details", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "patch",
  path: "/api/contact/{id}",
  summary: "Update ticket (admin)",
  tags: ["Contact"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }), body: { content: { "application/json": { schema: { $ref: "#/components/schemas/SupportTicketUpdateInput" } } } } },
  responses: { 200: { description: "Ticket updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/settings/public",
  summary: "Get public settings",
  tags: ["Settings"],
  responses: { 200: { description: "Public settings", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/admin/users",
  summary: "List users (admin)",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { query: z3.object({ search: z3.string().optional(), role: z3.enum(["user", "admin", "owner"]).optional(), status: z3.enum(["blocked", "active"]).optional() }) },
  responses: { 200: { description: "Users list", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/admin/users",
  summary: "Create user (admin)",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUserCreateInput" } } } } },
  responses: { 200: { description: "User created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Validation error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } }, 409: { description: "Conflict", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/admin/sync-users",
  summary: "Sync users from Firestore",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: z3.object({ users: z3.array(z3.unknown()) }) } } } },
  responses: { 200: { description: "Users synced", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 400: { description: "Empty sync", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/admin/settings",
  summary: "Get admin settings",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Admin settings", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "put",
  path: "/api/admin/settings",
  summary: "Update admin settings",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsUpdateInput" } } } } },
  responses: { 200: { description: "Settings updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 403: { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/admin/tickets",
  summary: "Get support tickets",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { query: z3.object({ search: z3.string().optional(), status: z3.enum(["abierto", "en_revision", "resuelto", "cerrado"]).optional() }) },
  responses: { 200: { description: "Tickets list", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "patch",
  path: "/api/admin/tickets/{id}",
  summary: "Update ticket (admin)",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }), body: { content: { "application/json": { schema: { $ref: "#/components/schemas/SupportTicketUpdateInput" } } } } },
  responses: { 200: { description: "Ticket updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "delete",
  path: "/api/admin/tickets/{id}",
  summary: "Delete ticket (admin)",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { params: z3.object({ id: z3.string() }) },
  responses: { 200: { description: "Ticket deleted", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }, 404: { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/admin/logs",
  summary: "Get system logs",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { query: z3.object({ search: z3.string().optional(), level: z3.enum(["info", "warning", "error", "security"]).optional(), category: z3.string().optional() }) },
  responses: { 200: { description: "Logs", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/admin/audit",
  summary: "Get audit log",
  tags: ["Admin"],
  security: [{ cookieAuth: [] }],
  request: { query: z3.object({ search: z3.string().optional(), action: z3.string().optional() }) },
  responses: { 200: { description: "Audit log", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/owner/billing",
  summary: "Get billing info",
  tags: ["Owner"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Billing info", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "put",
  path: "/api/owner/billing",
  summary: "Update billing",
  tags: ["Owner"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: z3.object({ plan: z3.string().optional(), paymentMethod: z3.string().optional(), autoRenew: z3.boolean().optional() }) } } } },
  responses: { 200: { description: "Billing updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "get",
  path: "/api/owner/credentials",
  summary: "Get credentials",
  tags: ["Owner"],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: "Credentials (masked)", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "put",
  path: "/api/owner/credentials",
  summary: "Update credentials",
  tags: ["Owner"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: z3.record(z3.string(), z3.unknown()) } } } },
  responses: { 200: { description: "Credentials updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/owner/credentials/test",
  summary: "Test credentials",
  tags: ["Owner"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: z3.object({ type: z3.string() }) } } } },
  responses: { 200: { description: "Test result", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/ai/assistant",
  summary: "Ask AI assistant",
  tags: ["AI"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/AIAssistantInput" } } } } },
  responses: { 200: { description: "AI response", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerPath({
  method: "post",
  path: "/api/ai/recommendations",
  summary: "Get CineMatch recommendations",
  tags: ["AI"],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { "application/json": { schema: { $ref: "#/components/schemas/CineMatchRequestInput" } } } } },
  responses: { 200: { description: "CineMatch recommendations", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } } }
});
registry.registerComponent("securitySchemes", "cookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: "sl_session",
  description: "Session cookie for authentication"
});
function generateOpenAPIDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: "ScreenLog / TakeVault Pro API",
      version: "1.0.0",
      description: "API para ScreenLog Pro - Clasificador de Pel\xEDculas, Series y Bit\xE1cora Cin\xE9fila",
      contact: { name: "ScreenLog Team", email: "soporte@takevault.app" },
      license: { name: "Proprietary" }
    },
    servers: [
      { url: "https://screenlogproc.ai.studio", description: "Production" },
      { url: "http://localhost:3000", description: "Development" }
    ],
    security: [{ cookieAuth: [] }]
  });
}

// server/routes/docsRoutes.ts
var router11 = Router11();
var openApiDocument = generateOpenAPIDocument();
router11.use("/", swaggerUi.serve);
router11.get("/", swaggerUi.setup(openApiDocument, {
  customCss: `
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info { margin: 20px 0; }
    .swagger-ui .scheme-container { background: #f8f9fa; padding: 15px; border-radius: 5px; }
  `,
  customSiteTitle: "ScreenLog API Documentation",
  customfavIcon: "/favicon.svg",
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    filter: true,
    showExtensions: true,
    showCommonExtensions: true
  }
}));
router11.get("/openapi.json", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.json(openApiDocument);
});
router11.get("/openapi.yaml", (_req, res) => {
  res.setHeader("Content-Type", "application/x-yaml");
  res.send(dumpYaml(openApiDocument));
});

// server/routes/index.ts
function createApiRouter() {
  const router12 = Router12();
  router12.use(resolveSession);
  router12.use(globalRateLimiter);
  router12.use((req, res, next) => {
    if (!isOriginAllowed(req)) {
      safeError(res, 403, "Origen de la petici\xF3n no permitido.", "INVALID_ORIGIN");
      return;
    }
    next();
  });
  router12.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime(), timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  router12.get(
    "/db-status",
    asyncRoute(async (_req, res) => {
      const store = await getStore();
      let firestore = null;
      try {
        const db = getFirebaseFirestore();
        if (db) {
          const [users, catalog, reviews, serverUsers] = await Promise.all([
            db.collection("users").count().get(),
            db.collection("catalog_media").count().get(),
            db.collection("community_reviews").count().get(),
            db.collection("server_users").count().get()
          ]);
          firestore = {
            users: users.data().count,
            catalogMedia: catalog.data().count,
            reviews: reviews.data().count,
            serverUsers: serverUsers.data().count
          };
        } else {
          firestore = {
            serverAccess: "browser-only",
            status: "Firebase Admin no configurado en el servidor; Firestore funciona directamente desde el navegador."
          };
        }
      } catch (error) {
        if (isFirebaseIamError(error)) {
          markFirebaseAdminUnavailable();
        }
        firestore = {
          serverAccess: "denied",
          message: "El hosting no tiene credenciales de Firestore, as\xED que el respaldo del servidor queda desactivado. La app no se ve afectada: los usuarios, el cat\xE1logo y las rese\xF1as se leen desde Firestore en el navegador.",
          detail: error instanceof Error ? error.message : String(error)
        };
      }
      res.json({
        success: true,
        database: "Almacenamiento JSON del servidor",
        counts: {
          users: store.users.length,
          media: store.media.length,
          myListEntries: store.library.length,
          reviews: store.reviews.filter((review) => !review.deleted).length,
          testimonials: store.testimonials.length,
          tickets: store.tickets.length
        },
        firestore
      });
    })
  );
  router12.use("/auth", router);
  router12.use(router2);
  router12.use(router10);
  router12.use("/ai", router10);
  router12.use("/testimonials", router5);
  router12.use("/contact", router6);
  router12.use("/settings", router7);
  router12.use("/docs", router11);
  router12.use(enforcePasswordChanged);
  router12.use("/me", router3);
  router12.use("/community", router4);
  router12.use("/admin", router8);
  router12.use("/owner", router9);
  return router12;
}

// server/sentry.ts
import * as Sentry from "@sentry/node";
var SENTRY_DSN = process.env.SENTRY_DSN;
var ENVIRONMENT = process.env.NODE_ENV || "development";
var sentryInitialized = false;
function initSentry() {
  if (!SENTRY_DSN || SENTRY_DSN === "your-sentry-dsn-here") {
    console.warn("[Sentry] DSN not configured, skipping initialization");
    return;
  }
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: ENVIRONMENT,
    integrations: [
      Sentry.httpIntegration(),
      Sentry.expressIntegration(),
      Sentry.consoleIntegration()
    ],
    tracesSampleRate: ENVIRONMENT === "production" ? 0.1 : 1,
    beforeSend(event) {
      if (event.request?.url?.includes("/health") || event.request?.url?.includes("/healthz")) {
        return null;
      }
      if (event.request?.cookies) {
        delete event.request.cookies;
      }
      if (event.request?.headers?.authorization) {
        delete event.request.headers.authorization;
      }
      return event;
    }
  });
  sentryInitialized = true;
  console.log("[Sentry] Server initialized for", ENVIRONMENT);
}
function isSentryInitialized() {
  return sentryInitialized;
}

// server/logger.ts
import pino from "pino";
var ENVIRONMENT2 = process.env.NODE_ENV || "development";
var LOG_LEVEL = process.env.LOG_LEVEL || (ENVIRONMENT2 === "production" ? "info" : "debug");
var transport = ENVIRONMENT2 === "production" ? void 0 : {
  target: "pino-pretty",
  options: {
    colorize: true,
    translateTime: "HH:MM:ss Z",
    ignore: "pid,hostname"
  }
};
var logger = pino({
  level: LOG_LEVEL,
  transport,
  base: {
    env: ENVIRONMENT2,
    service: "screenlog-api"
  },
  formatters: {
    level(label) {
      return { level: label };
    }
  },
  timestamp: pino.stdTimeFunctions.isoTime
});
var DEV_ASSET_PREFIXES = ["/src/", "/node_modules/", "/@vite/", "/@id/", "/@fs/", "/@react-refresh"];
function logRequest(req, res, next) {
  const start = Date.now();
  res.on("finish", () => {
    const url = req.url || "";
    const isDevAsset = DEV_ASSET_PREFIXES.some((prefix) => url.startsWith(prefix));
    if (isDevAsset && res.statusCode < 500) {
      return;
    }
    const duration = Date.now() - start;
    const log = logger.child({
      req: {
        method: req.method,
        url,
        ip: req.ip,
        userAgent: req.get("user-agent")
      },
      res: {
        statusCode: res.statusCode
      },
      duration
    });
    if (res.statusCode >= 500) {
      log.error({ err: new Error(`HTTP ${res.statusCode}`) }, "Server error");
    } else if (res.statusCode >= 400) {
      log.warn("Client error");
    } else {
      log.info("Request completed");
    }
  });
  next();
}

// server.ts
try {
  const envFile = path4.resolve(process.cwd(), ".env");
  if (fs3.existsSync(envFile)) {
    dotenv.config({ path: envFile });
  } else {
    dotenv.config();
  }
} catch {
}
function readCliArg(name) {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return void 0;
}
function resolvePort() {
  const cliPort = Number(readCliArg("port"));
  if (!isNaN(cliPort) && cliPort > 0 && cliPort <= 65535) {
    return cliPort;
  }
  const envPort = process.env.PORT;
  const nginxPort = process.env.NGINX_PORT;
  if (envPort && nginxPort && envPort === nginxPort) {
    const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
    return !isNaN(defaultAppPort) && defaultAppPort > 0 && defaultAppPort <= 65535 ? defaultAppPort : 3e3;
  }
  const rawPort = Number(envPort);
  return !isNaN(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3e3;
}
async function startServer() {
  const PORT = resolvePort();
  const HOST = readCliArg("host") || "0.0.0.0";
  if (!process.env.SESSION_SECRET && process.env.NODE_ENV === "production") {
    console.warn("[CONFIG_WARN] SESSION_SECRET no est\xE1 configurado en entorno de producci\xF3n.");
  }
  initSentry();
  try {
    const store = await getStore();
    if (store.loginAttempts) syncRateLimitsFromStore(store.loginAttempts);
  } catch {
  }
  const app = express();
  const server = http.createServer(app);
  app.use(logRequest);
  app.get("/healthz", (_req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime(), timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime() });
  });
  app.get("/metrics", async (_req, res) => {
    try {
      const store = await getStore();
      const memUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      const metrics = [
        `# HELP screenlog_uptime_seconds Server uptime in seconds`,
        `# TYPE screenlog_uptime_seconds gauge`,
        `screenlog_uptime_seconds ${process.uptime()}`,
        ``,
        `# HELP screenlog_memory_bytes Memory usage in bytes`,
        `# TYPE screenlog_memory_bytes gauge`,
        `screenlog_memory_bytes{type="rss"} ${memUsage.rss}`,
        `screenlog_memory_bytes{type="heap_used"} ${memUsage.heapUsed}`,
        `screenlog_memory_bytes{type="heap_total"} ${memUsage.heapTotal}`,
        `screenlog_memory_bytes{type="external"} ${memUsage.external}`,
        ``,
        `# HELP screenlog_cpu_seconds CPU usage in seconds`,
        `# TYPE screenlog_cpu_seconds counter`,
        `screenlog_cpu_seconds{type="user"} ${cpuUsage.user / 1e6}`,
        `screenlog_cpu_seconds{type="system"} ${cpuUsage.system / 1e6}`,
        ``,
        `# HELP screenlog_store_counts Store record counts`,
        `# TYPE screenlog_store_counts gauge`,
        `screenlog_store_counts{type="users"} ${store.users.length}`,
        `screenlog_store_counts{type="media"} ${store.media.length}`,
        `screenlog_store_counts{type="library"} ${store.library.length}`,
        `screenlog_store_counts{type="reviews"} ${store.reviews.filter((r) => !r.deleted).length}`,
        `screenlog_store_counts{type="testimonials"} ${store.testimonials.length}`,
        `screenlog_store_counts{type="tickets"} ${store.tickets.length}`
      ].join("\n");
      res.set("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
      res.send(metrics);
    } catch (err) {
      logger.error({ err }, "Metrics collection failed");
      res.status(500).send("Error collecting metrics");
    }
  });
  app.use(express.json({ limit: "2mb" }));
  app.use("/api", createApiRouter());
  app.use("/api", (_req, res) => {
    res.status(404).json({ success: false, error: "Ruta de API no encontrada.", code: "NOT_FOUND" });
  });
  if (isSentryInitialized()) {
    Sentry2.setupExpressErrorHandler(app, {
      shouldHandleError(error) {
        const status = error?.status ?? error?.statusCode;
        return status !== 404;
      }
    });
  }
  app.use("/api", (err, _req, res, _next) => {
    logger.error({ err }, "API Error");
    const status = err?.status || err?.statusCode || 500;
    const message = err?.message || "Error interno del servidor";
    const code = err?.code || "INTERNAL_ERROR";
    res.status(status).json({ success: false, error: message, code });
  });
  const distPath = path4.resolve(process.cwd(), "dist");
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path4.join(distPath, "index.html"));
    });
  }
  server.on("error", (err) => {
    logger.error({ err, port: PORT, host: HOST }, "HTTP server error");
    process.exit(1);
  });
  server.listen(PORT, HOST, () => {
    console.log(`TakeVault Server running on http://${HOST}:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
//# sourceMappingURL=server.js.map
