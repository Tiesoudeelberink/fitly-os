import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, linksOf } from '#/lib/field-values.ts'

/**
 * Content & Scripts: the content state of every client (overview) and of one client (dashboard), and the
 * content management of phase 2: film days, the script library with versions, backlog status, the test
 * plan and learnings. Figures and the content advice come from the FITLY OS export (lib/content-intel.ts,
 * stored in the Content field); everything a person decides or writes lives in this app's own tables.
 * Nothing here touches Meta, GoHighLevel or Drive.
 */

/** Managers and team write; viewers only read. */
const WRITE_GROUPS = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]
function mayWrite(groups: string[] | undefined) {
  if (!groups?.some((g) => WRITE_GROUPS.includes(g)))
    throw new Error('Alleen het Fitly-team mag dit aanpassen.')
}

// ── Queries and mutations ──

const dashboardsQuery = defineQuery({
  id: 'contentDashboards',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    dashboard: 'uZ52Z',
    dashboard2: 'Sv3gu',
    dashboard3: 'l60ip',
    content: 'X1ces',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const scriptsQuery = defineQuery({
  id: 'contentScripts',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  fields: {
    Titel: 'ZRfwi',
    Status: '9iCZ0',
    klant: '6gcdI',
    hook: '4zuKq',
    angle: '0rHkG',
    script: '9npmo',
    filmdatum: 'go9kc',
    driveLink: 'ecw4y',
    filmdag: 's5eXn',
    hypothese: 'i9fn6',
    doelgroep: 'jr3rH',
    aanbod: 'hhPZT',
    cta: 'Iy84X',
    auteur: 'JWZvB',
    versie: 'knFt5',
    Created: 'fH4sB',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const scriptCreate = defineMutation({
  id: 'contentScriptCreate',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  operation: 'create',
  fields: {
    Titel: 'ZRfwi',
    Status: '9iCZ0',
    klant: '6gcdI',
    hook: '4zuKq',
    angle: '0rHkG',
    script: '9npmo',
    filmdatum: 'go9kc',
    driveLink: 'ecw4y',
    filmdag: 's5eXn',
    hypothese: 'i9fn6',
    doelgroep: 'jr3rH',
    aanbod: 'hhPZT',
    cta: 'Iy84X',
    auteur: 'JWZvB',
    versie: 'knFt5',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const scriptUpdate = defineMutation({
  id: 'contentScriptUpdate',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  operation: 'update',
  fields: {
    Titel: 'ZRfwi',
    Status: '9iCZ0',
    klant: '6gcdI',
    hook: '4zuKq',
    angle: '0rHkG',
    script: '9npmo',
    filmdatum: 'go9kc',
    driveLink: 'ecw4y',
    filmdag: 's5eXn',
    hypothese: 'i9fn6',
    doelgroep: 'jr3rH',
    aanbod: 'hhPZT',
    cta: 'Iy84X',
    auteur: 'JWZvB',
    versie: 'knFt5',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const versionsQuery = defineQuery({
  id: 'contentScriptVersions',
  datasourceId: '1c558ad7-3882-44bc-9769-b520597251c2',
  fields: {
    Titel: 'D3jAB',
    script: 'eAZKV',
    versie: 'a83aG',
    soort: 'MEQ8t',
    tekst: 'lKoNq',
    hook: 'NfIFU',
    door: 'ze87w',
    toelichting: 'r1ZyM',
    Created: 'pHxQ3',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const versionCreate = defineMutation({
  id: 'contentScriptVersionCreate',
  datasourceId: '1c558ad7-3882-44bc-9769-b520597251c2',
  operation: 'create',
  fields: {
    Titel: 'D3jAB',
    script: 'eAZKV',
    versie: 'a83aG',
    soort: 'MEQ8t',
    tekst: 'lKoNq',
    hook: 'NfIFU',
    door: 'ze87w',
    toelichting: 'r1ZyM',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const filmdagenQuery = defineQuery({
  id: 'contentFilmdagen',
  datasourceId: '8b96ede5-d176-479e-9749-1eef252d2dd6',
  fields: {
    Naam: '8KfBs',
    klant: 'SFv9s',
    sleutel: '0ikEu',
    datum: 'QVKjc',
    locatie: '4zAgG',
    sprekers: 'cPOIe',
    aanbod: 'fZ9LV',
    doelgroep: 'a2KfY',
    doel: '2r7GH',
    Status: 'dTUfK',
    driveLink: 'uSlSR',
    notities: 'nJXKf',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const filmdagCreate = defineMutation({
  id: 'contentFilmdagCreate',
  datasourceId: '8b96ede5-d176-479e-9749-1eef252d2dd6',
  operation: 'create',
  fields: {
    Naam: '8KfBs',
    klant: 'SFv9s',
    sleutel: '0ikEu',
    datum: 'QVKjc',
    locatie: '4zAgG',
    sprekers: 'cPOIe',
    aanbod: 'fZ9LV',
    doelgroep: 'a2KfY',
    doel: '2r7GH',
    Status: 'dTUfK',
    driveLink: 'uSlSR',
    notities: 'nJXKf',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const filmdagUpdate = defineMutation({
  id: 'contentFilmdagUpdate',
  datasourceId: '8b96ede5-d176-479e-9749-1eef252d2dd6',
  operation: 'update',
  fields: {
    Naam: '8KfBs',
    klant: 'SFv9s',
    sleutel: '0ikEu',
    datum: 'QVKjc',
    locatie: '4zAgG',
    sprekers: 'cPOIe',
    aanbod: 'fZ9LV',
    doelgroep: 'a2KfY',
    doel: '2r7GH',
    Status: 'dTUfK',
    driveLink: 'uSlSR',
    notities: 'nJXKf',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const testsQuery = defineQuery({
  id: 'contentTests',
  datasourceId: '7c69b455-72bb-4e6b-abc1-3ffff71acdbf',
  fields: {
    Titel: 'wEyzk',
    klant: 'iuJ4a',
    startdatum: 'Cwz0y',
    creative: 'F0AC3',
    bestand: 'QprW6',
    hypothese: 'J8qca',
    variabele: 'UJe3c',
    waarom: 'YXgwH',
    potentie: 'xLqCl',
    prioriteit: 'Zwxzj',
    budget: 'UaMYf',
    criterium: '6YA1Y',
    evaluatiedatum: 'PxZ6r',
    verantwoordelijke: '5MPDd',
    Status: 'wSiOG',
    uitkomst: '9IBi6',
    bevestigd: 'Mf7ti',
    learning: 'GhHjg',
    Created: 'w1YGQ',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const testCreate = defineMutation({
  id: 'contentTestCreate',
  datasourceId: '7c69b455-72bb-4e6b-abc1-3ffff71acdbf',
  operation: 'create',
  fields: {
    Titel: 'wEyzk',
    klant: 'iuJ4a',
    startdatum: 'Cwz0y',
    creative: 'F0AC3',
    bestand: 'QprW6',
    hypothese: 'J8qca',
    variabele: 'UJe3c',
    waarom: 'YXgwH',
    potentie: 'xLqCl',
    prioriteit: 'Zwxzj',
    budget: 'UaMYf',
    criterium: '6YA1Y',
    evaluatiedatum: 'PxZ6r',
    verantwoordelijke: '5MPDd',
    Status: 'wSiOG',
    uitkomst: '9IBi6',
    bevestigd: 'Mf7ti',
    learning: 'GhHjg',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const testUpdate = defineMutation({
  id: 'contentTestUpdate',
  datasourceId: '7c69b455-72bb-4e6b-abc1-3ffff71acdbf',
  operation: 'update',
  fields: {
    Titel: 'wEyzk',
    klant: 'iuJ4a',
    startdatum: 'Cwz0y',
    creative: 'F0AC3',
    bestand: 'QprW6',
    hypothese: 'J8qca',
    variabele: 'UJe3c',
    waarom: 'YXgwH',
    potentie: 'xLqCl',
    prioriteit: 'Zwxzj',
    budget: 'UaMYf',
    criterium: '6YA1Y',
    evaluatiedatum: 'PxZ6r',
    verantwoordelijke: '5MPDd',
    Status: 'wSiOG',
    uitkomst: '9IBi6',
    bevestigd: 'Mf7ti',
    learning: 'GhHjg',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const backlogQuery = defineQuery({
  id: 'contentBacklog',
  datasourceId: 'e70fa4bd-dea8-4bdd-b22f-f8a10650776d',
  fields: {
    Bestand: '3PDvt',
    klant: '5nWT5',
    fileId: '2BQ7i',
    prioriteit: 'OFWQe',
    Status: 'mNRhj',
    notitie: '5dXeU',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const backlogCreate = defineMutation({
  id: 'contentBacklogCreate',
  datasourceId: 'e70fa4bd-dea8-4bdd-b22f-f8a10650776d',
  operation: 'create',
  fields: {
    Bestand: '3PDvt',
    klant: '5nWT5',
    fileId: '2BQ7i',
    prioriteit: 'OFWQe',
    Status: 'mNRhj',
    notitie: '5dXeU',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const backlogUpdate = defineMutation({
  id: 'contentBacklogUpdate',
  datasourceId: 'e70fa4bd-dea8-4bdd-b22f-f8a10650776d',
  operation: 'update',
  fields: {
    Bestand: '3PDvt',
    klant: '5nWT5',
    fileId: '2BQ7i',
    prioriteit: 'OFWQe',
    Status: 'mNRhj',
    notitie: '5dXeU',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const learningsQuery = defineQuery({
  id: 'contentLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  fields: {
    Titel: '2ZMgl',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    historie: '9LXvu',
    creatives: 'g8U5P',
    evaluatie: 'bMtkL',
    relevantie: 'SfsJv',
    Created: 'SpUxs',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})
const learningCreate = defineMutation({
  id: 'contentLearningCreate',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  operation: 'create',
  fields: {
    Titel: '2ZMgl',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    historie: '9LXvu',
    creatives: 'g8U5P',
    evaluatie: 'bMtkL',
    relevantie: 'SfsJv',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const learningUpdate = defineMutation({
  id: 'contentLearningUpdate',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  operation: 'update',
  fields: {
    Titel: '2ZMgl',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    historie: '9LXvu',
    creatives: 'g8U5P',
    evaluatie: 'bMtkL',
    relevantie: 'SfsJv',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const klantQuery = defineQuery({
  id: 'contentKlant',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: { Label: 'UwxjZ' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

// ── Choice ids (Softr select fields are written by id) ──

export const SCRIPT_STATUS = {
  Idee: '177dbf97-2d69-4a61-a8fd-729862ee8265',
  Concept: '765f1b5c-054b-4857-b9f4-a6e2a35051c2',
  Script: '39209f9d-3b52-4fe8-9068-5a9293273a66',
  Goedgekeurd: 'e12b754b-9856-4f13-84f9-9857c97f1ecc',
  'Filmdag gepland': '9b7315dd-3190-4554-af69-596c9f62ed3f',
  Gefilmd: '8abf3bc8-0e03-4622-828b-a3292fcf8d13',
  'In montage': 'd182c916-64f0-4ad2-be86-f7366b23d80b',
  Gemonteerd: '908b1b53-ad69-4c9d-b165-dae0d1521616',
  Live: '6445b871-7fd6-4fa7-bb97-c4a4ea40153d',
  Geëvalueerd: '7f6d3f4f-7ea4-4071-bd95-c109dc9c8939',
  Gearchiveerd: 'aff9cb54-1aef-45eb-9b34-7a619d52fcdd',
} as const
const VERSION_SOORT = {
  'Oorspronkelijk AI-script': '79631eac-64b5-4323-acff-9b855fe32129',
  'Handmatig aangepast': 'a5301bab-ec8f-46c5-88af-1149a93f1825',
  'Definitief gefilmd': '035b3554-0c04-4f63-a4e0-787785a02adb',
  'Definitief gemonteerd': 'fcc7a372-7a34-41dc-9b35-1cbb2998a7b7',
  Geïmporteerd: '02685437-a2af-4964-abf6-34115aac4468',
} as const
export const FILMDAG_STATUS = {
  Concept: '456fcec7-6dac-4b9a-b56a-fc68a16d7e5a',
  'In voorbereiding': 'd72a7a0c-8b15-4834-aa79-7c75f25dc94f',
  Gepland: '882e6b4c-b9c7-4612-ac12-b2108e4de38e',
  Gefilmd: 'ae1dcbaa-2fcd-425b-91e7-a33b0aa60613',
  'In montage': '6106db85-cd49-42ff-86d8-0ffc6fc49376',
  Afgerond: 'c3f16faa-ad32-4492-a844-56f58238c0d0',
  Geëvalueerd: '11d526dc-9991-45f0-98e0-28fd16379f6d',
} as const
export const TEST_STATUS = {
  Voorgesteld: '644f4281-91af-468d-8144-5a0eb8a48773',
  Goedgekeurd: '41a4c587-8e8b-4d5c-9a5e-bff339f82b3d',
  Gepland: '2f053b89-2507-45a7-8b0d-7dea37d0630f',
  'In montage': '2ebdcb96-f0a0-41af-86e7-9704ba933e5e',
  Live: '54de2bf9-c248-41e7-86f9-7f35d156acde',
  'Wacht op resultaten': 'eb0becd5-8f7d-46e3-8f90-2abf23452622',
  Geëvalueerd: '8368cc4a-9059-4683-a9c5-6229045b2958',
  Afgerond: '3ca6911a-aac2-477b-b848-fa66167410f7',
} as const
export const TEST_VARIABELE = {
  Hook: '7237922b-a798-4eef-b39a-508cecbd33aa',
  Body: '841ca76f-3b6f-43f0-a338-c0e8966c7672',
  CTA: '739b64a9-41c1-4ea1-b6ae-95dd17089680',
  Angle: 'dc8119f5-f1a4-4fb2-98cf-0c6117706a49',
  Aanbod: 'b45d4411-4674-41b4-aa86-a7b61ee744a5',
  Spreker: '4176096d-a4d6-4521-8c43-db1a7513805f',
  Format: '29f83f13-1bcf-4aa6-9c09-5f59b0825ea5',
  Anders: '86fc73b6-ec67-4632-8f61-9163ef017de2',
} as const
const TEST_POTENTIE = {
  Hoog: '2518506b-c912-48c2-8684-e78ab46d0ec5',
  Midden: 'e4c950ce-a537-4f0a-b9f9-3c18bebde809',
  Laag: 'f7d102b3-a8bd-4108-8228-be77b1cda15f',
} as const
const TEST_PRIORITEIT = {
  Hoog: 'bdbfed59-e7a2-41d3-bb80-22f1ec6516ed',
  Midden: '3283fb78-aee6-4010-8794-a8b3d880002c',
  Laag: '239ec4b6-49be-4153-a447-f84571586a6a',
} as const
const TEST_BEVESTIGD = {
  Ja: 'bebb92dc-77ff-4db8-81fe-3675b4192e90',
  Nee: '158b148c-0f7a-406c-b07a-f61088a8e361',
  Deels: '727abfd6-1d9c-4366-993d-74938865d70e',
  Onbeslist: '1c073dcd-2912-47e5-ad04-a1d388f88e22',
} as const
const BACKLOG_PRIORITEIT = {
  Hoog: '9c145364-5aaf-4d00-87e9-d6812c0b9e57',
  Midden: '05727696-4e86-4db5-aabd-0aeb20c69eeb',
  Laag: '4c5f40de-2a23-4050-8b73-1614676804ae',
} as const
export const BACKLOG_STATUS = {
  Actief: 'cbd5d44c-e352-4098-a9f0-c7fdce2006f4',
  'Verouderd aanbod': '2e7ced3b-f1bc-410e-a471-543c1136242c',
  'Nieuwe opname nodig': '4bcfe561-c1b6-4a4d-92ee-435762c5a35a',
  Gearchiveerd: '5629d151-4ced-4182-bd89-ea4f5ae90aec',
} as const
export const EVIDENCE = {
  Bevestigd: 'f46333a9-7269-4203-9bb4-0405e812a490',
  Aannemelijk: 'cfe4dc4d-2cb5-4062-8572-57a4cdb31c44',
  Voorlopig: 'def4e12e-bd80-48cd-8cfb-9e8a1965fd33',
  Onbewezen: '57add61f-e696-4c82-a252-1d6dbe907ce0',
  Weerlegd: '6d78300c-7398-4c61-bf5f-a3cda1b6b714',
} as const
const LEARNING_CREATIVE = 'dc82209c-f79c-4d4a-b570-65e828c094b5'

const keys = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]

// ── Helpers ──

const docOf = (f: {
  dashboard?: string | null
  dashboard2?: string | null
  dashboard3?: string | null
}) => `${f.dashboard ?? ''}${f.dashboard2 ?? ''}${f.dashboard3 ?? ''}`

/** The content JSON: the Content field, or for an older import the contentIntel inside the dashboard. */
function contentOf(
  f: { content?: string | null },
  doc: { contentIntel?: unknown },
): string | null {
  if (f.content) return f.content
  return doc.contentIntel === undefined
    ? null
    : JSON.stringify(doc.contentIntel)
}

const today = () => new Date().toISOString().slice(0, 10)
const nlDate = (iso: string) => iso.split('-').reverse().join('-')
const who = (
  u: { fullName?: string | null; email?: string | null } | null | undefined,
) => u?.fullName?.trim() || u?.email || 'onbekend'
const label = (v: Parameters<typeof linksOf>[0]): string | null => {
  const l = linksOf(v)[0]?.label
  return typeof l === 'string' ? l : null
}
const optional = (s: string | null | undefined) =>
  s === undefined ? undefined : s === null || s.trim() === '' ? null : s.trim()

/** A script still to film or edit: anything not yet filmed, live or archived. */
const DONE = /gefilmd|live|gearchiveerd|afgerond|gemonteerd|geëvalueerd/i

async function klantIdOf(name: string) {
  const { records } = await ds
    .list(klantQuery)
    .where((q) => q.Label.is(name))
    .limit(1)
  return records[0]?.id ?? null
}

// ── Overview ──

export type ContentRow = {
  slug: string
  name: string
  type: string | null
  status: string | null
  mediaBuyer: string | null
  hasData: boolean
  lastFilmDay: string | null
  filmed: number | null
  tested: number | null
  backlog: number | null
  backlogUpper: boolean
  winners: number | null
  advice: string | null
  urgency: string | null
  nextAction: string | null
  plannedFilmDays: number
  openScripts: number
}

type CiLite = {
  counts: {
    filmed: number
    tested: number
    backlog: number
    backlogReady?: number
    backlogIsUpperBound: boolean
    winners: number
    plannedFilmDays: number
  }
  advice: { kind: string; urgency: string; nextAction: string }
  lastFilmDay: string | null
}

/** Every client with its content state, for the Content Intelligence overview. */
export const loadContentOverview = createServerFn().handler(
  async (): Promise<ContentRow[]> => {
    const [{ records: dashes }, { records: scripts }] = await Promise.all([
      ds.list(dashboardsQuery).limit(100),
      ds.list(scriptsQuery).limit(500),
    ])
    const openBy = new Map<string, number>()
    for (const s of scripts) {
      const k = linksOf(s.fields.klant)[0]?.label
      const st = label(s.fields.Status) ?? ''
      if (k && !DONE.test(st)) openBy.set(k, (openBy.get(k) ?? 0) + 1)
    }
    return dashes
      .filter((r) => (r.fields.slug ?? '') !== '')
      .map((r): ContentRow => {
        const name = r.fields.klant ?? r.fields.slug ?? ''
        let doc: {
          type?: string | null
          status?: string | null
          mediaBuyer?: string | null
          contentIntel?: CiLite
        } = {}
        try {
          doc = JSON.parse(docOf(r.fields)) as typeof doc
        } catch {
          doc = {}
        }
        let ci: CiLite | undefined
        try {
          const raw = contentOf(r.fields, doc)
          ci = raw ? (JSON.parse(raw) as CiLite) : undefined
        } catch {
          ci = undefined
        }
        return {
          slug: r.fields.slug ?? '',
          name,
          type: doc.type ?? null,
          status: doc.status ?? null,
          mediaBuyer: doc.mediaBuyer ?? null,
          hasData: ci !== undefined,
          lastFilmDay: ci?.lastFilmDay ?? null,
          filmed: ci?.counts.filmed ?? null,
          tested: ci?.counts.tested ?? null,
          backlog: ci ? (ci.counts.backlogReady ?? ci.counts.backlog) : null,
          backlogUpper: ci?.counts.backlogIsUpperBound ?? false,
          winners: ci?.counts.winners ?? null,
          advice: ci?.advice.kind ?? null,
          urgency: ci?.advice.urgency ?? null,
          nextAction: ci?.advice.nextAction ?? null,
          plannedFilmDays: ci?.counts.plannedFilmDays ?? 0,
          openScripts: openBy.get(name) ?? 0,
        }
      })
      .sort((a, b) => {
        const rank = (x: ContentRow) =>
          x.urgency === 'hoog'
            ? 0
            : x.urgency === 'midden'
              ? 1
              : x.hasData
                ? 2
                : 3
        return rank(a) - rank(b) || a.name.localeCompare(b.name, 'nl')
      })
  },
)

// ── One client ──

export type ScriptRow = {
  id: string
  title: string
  status: string | null
  hook: string
  angle: string
  script: string
  filmDate: string | null
  driveLink: string
  filmdagId: string | null
  filmdag: string | null
  hypothesis: string
  audience: string
  offer: string
  cta: string
  author: string
  version: number | null
  created: string | null
}
export type LearningRow = {
  id: string
  title: string
  text: string
  evidence: string | null
  kind: string | null
  created: string | null
  history: string
  creatives: string
  lastEvaluation: string | null
  relevance: string
}
export type FilmdagRow = {
  id: string
  name: string
  key: string
  date: string | null
  location: string
  speakers: string
  offer: string
  audience: string
  goal: string
  status: string | null
  driveLink: string
  notes: string
}
export type TestRow = {
  id: string
  title: string
  start: string | null
  creative: string
  file: string
  hypothesis: string
  variable: string | null
  why: string
  potential: string | null
  priority: string | null
  budget: number | null
  criterion: string
  evaluationDate: string | null
  owner: string
  status: string | null
  outcome: string
  confirmed: string | null
  learning: string | null
  created: string | null
}
export type BacklogStatusRow = {
  id: string
  fileId: string
  priority: string | null
  status: string | null
  note: string
}

/** One client's content dashboard: the export's content JSON plus everything the team manages here. */
export const loadContentClient = createServerFn()
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { records } = await ds
      .list(dashboardsQuery)
      .where((q) => q.slug.is(data.slug))
      .limit(1)
    const row = records[0]
    if (!row?.fields.dashboard) return null
    const name = row.fields.klant ?? ''
    let doc: {
      slug?: string
      name?: string
      type?: string | null
      dataEnd?: string | null
      contentIntel?: unknown
    } = {}
    try {
      doc = JSON.parse(docOf(row.fields)) as typeof doc
    } catch {
      doc = {}
    }
    const klantId = await klantIdOf(name)
    const none = { records: [] }
    const [scripts, learnings, filmdagen, tests, backlog] = klantId
      ? await Promise.all([
          ds
            .list(scriptsQuery)
            .where((q) => q.klant.is(klantId))
            .limit(200),
          ds
            .list(learningsQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.Created.desc)
            .limit(100),
          ds
            .list(filmdagenQuery)
            .where((q) => q.klant.is(klantId))
            .limit(50),
          ds
            .list(testsQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.Created.desc)
            .limit(100),
          ds
            .list(backlogQuery)
            .where((q) => q.klant.is(klantId))
            .limit(500),
        ])
      : [none, none, none, none, none]
    return {
      klantId,
      slug: data.slug,
      name: doc.name ?? name,
      type: doc.type ?? null,
      dataEnd: doc.dataEnd ?? null,
      content: contentOf(row.fields, doc),
      scripts: scripts.records.map((s): ScriptRow => ({
        id: s.id,
        title: fieldText(s.fields.Titel),
        status: label(s.fields.Status),
        hook: fieldText(s.fields.hook),
        angle: fieldText(s.fields.angle),
        script: fieldText(s.fields.script),
        filmDate: dateText(s.fields.filmdatum),
        driveLink: fieldText(s.fields.driveLink),
        filmdagId: linksOf(s.fields.filmdag)[0]?.id ?? null,
        filmdag: label(s.fields.filmdag),
        hypothesis: fieldText(s.fields.hypothese),
        audience: fieldText(s.fields.doelgroep),
        offer: fieldText(s.fields.aanbod),
        cta: fieldText(s.fields.cta),
        author: fieldText(s.fields.auteur),
        version: typeof s.fields.versie === 'number' ? s.fields.versie : null,
        created: dateText(s.fields.Created),
      })),
      learnings: learnings.records.map((l): LearningRow => ({
        id: l.id,
        title: fieldText(l.fields.Titel),
        text: fieldText(l.fields.tekst),
        evidence: label(l.fields.bewijsniveau),
        kind: label(l.fields.soort),
        created: dateText(l.fields.Created),
        history: fieldText(l.fields.historie),
        creatives: fieldText(l.fields.creatives),
        lastEvaluation: dateText(l.fields.evaluatie),
        relevance: fieldText(l.fields.relevantie),
      })),
      filmdagen: filmdagen.records
        .map((f): FilmdagRow => ({
          id: f.id,
          name: fieldText(f.fields.Naam),
          key: fieldText(f.fields.sleutel),
          date: dateText(f.fields.datum),
          location: fieldText(f.fields.locatie),
          speakers: fieldText(f.fields.sprekers),
          offer: fieldText(f.fields.aanbod),
          audience: fieldText(f.fields.doelgroep),
          goal: fieldText(f.fields.doel),
          status: label(f.fields.Status),
          driveLink: fieldText(f.fields.driveLink),
          notes: fieldText(f.fields.notities),
        }))
        .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')),
      tests: tests.records.map((t): TestRow => ({
        id: t.id,
        title: fieldText(t.fields.Titel),
        start: dateText(t.fields.startdatum),
        creative: fieldText(t.fields.creative),
        file: fieldText(t.fields.bestand),
        hypothesis: fieldText(t.fields.hypothese),
        variable: label(t.fields.variabele),
        why: fieldText(t.fields.waarom),
        potential: label(t.fields.potentie),
        priority: label(t.fields.prioriteit),
        budget: typeof t.fields.budget === 'number' ? t.fields.budget : null,
        criterion: fieldText(t.fields.criterium),
        evaluationDate: dateText(t.fields.evaluatiedatum),
        owner: fieldText(t.fields.verantwoordelijke),
        status: label(t.fields.Status),
        outcome: fieldText(t.fields.uitkomst),
        confirmed: label(t.fields.bevestigd),
        learning: label(t.fields.learning),
        created: dateText(t.fields.Created),
      })),
      backlogStatus: backlog.records.map((b): BacklogStatusRow => ({
        id: b.id,
        fileId: fieldText(b.fields.fileId),
        priority: label(b.fields.prioriteit),
        status: label(b.fields.Status),
        note: fieldText(b.fields.notitie),
      })),
    }
  })

// ── Film days ──

const filmdagIn = z.object({
  id: z.string().nullable(),
  klantId: z.string().min(1),
  naam: z.string().trim().min(1).max(120),
  sleutel: z.string().trim().max(60).nullable(),
  datum: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  locatie: z.string().max(300),
  sprekers: z.string().max(300),
  aanbod: z.string().max(300),
  doelgroep: z.string().max(300),
  doel: z.string().max(4000),
  status: z.enum(keys(FILMDAG_STATUS)),
  driveLink: z.string().max(500),
  notities: z.string().max(4000),
})

/** Create or change a film day. A new one starts as a plan; its files appear once FITLY OS sees the Drive folder. */
export const saveFilmdag = createServerFn({ method: 'POST' })
  .validator(filmdagIn)
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    if (
      data.driveLink &&
      !/^https:\/\/(drive|docs)\.google\.com\//.test(data.driveLink)
    )
      throw new Error('De Drive-link moet een Google Drive-adres zijn.')
    const values = {
      Naam: data.naam,
      klant: { id: data.klantId },
      sleutel: optional(data.sleutel) ?? data.naam,
      datum: data.datum,
      locatie: optional(data.locatie),
      sprekers: optional(data.sprekers),
      aanbod: optional(data.aanbod),
      doelgroep: optional(data.doelgroep),
      doel: optional(data.doel),
      Status: { id: FILMDAG_STATUS[data.status] },
      driveLink: optional(data.driveLink),
      notities: optional(data.notities),
    }
    if (data.id) {
      await ds.update(filmdagUpdate, { id: data.id, data: values })
      return { id: data.id }
    }
    const created = await ds.create(filmdagCreate, { data: values })
    return { id: created.id }
  })

// ── Scripts and versions ──

const scriptIn = z.object({
  id: z.string().nullable(),
  klantId: z.string().min(1),
  titel: z.string().trim().min(1).max(200),
  status: z.enum(keys(SCRIPT_STATUS)),
  hook: z.string().max(4000),
  angle: z.string().max(200),
  script: z.string().max(30000),
  cta: z.string().max(500),
  doelgroep: z.string().max(300),
  aanbod: z.string().max(300),
  hypothese: z.string().max(4000),
  filmdagId: z.string().nullable(),
  soort: z.enum(keys(VERSION_SOORT)),
  toelichting: z.string().max(300),
})

/**
 * Save a script. A change to the text or the hook becomes a new version; the previous text stays in the
 * version history (a script from before the history existed gets its original saved as version 1 first).
 */
export const saveScript = createServerFn({ method: 'POST' })
  .validator(scriptIn)
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const editor = who(context.user)
    const meta = {
      Titel: data.titel,
      klant: { id: data.klantId },
      Status: { id: SCRIPT_STATUS[data.status] },
      angle: optional(data.angle),
      cta: optional(data.cta),
      doelgroep: optional(data.doelgroep),
      aanbod: optional(data.aanbod),
      hypothese: optional(data.hypothese),
      filmdag: data.filmdagId ? { id: data.filmdagId } : null,
    }
    if (!data.id) {
      const created = await ds.create(scriptCreate, {
        data: {
          ...meta,
          hook: optional(data.hook),
          script: optional(data.script),
          auteur: editor,
          versie: 1,
        },
      })
      await ds.create(versionCreate, {
        data: {
          Titel: `${data.titel} · v1`,
          script: { id: created.id },
          versie: 1,
          soort: { id: VERSION_SOORT[data.soort] },
          tekst: optional(data.script),
          hook: optional(data.hook),
          door: editor,
          toelichting: optional(data.toelichting) ?? 'Eerste versie',
        },
      })
      return { id: created.id, version: 1 }
    }
    const current = await ds.get(scriptsQuery, { id: data.id })
    if (!current) throw new Error('Script niet gevonden.')
    const oldText = fieldText(current.fields.script)
    const oldHook = fieldText(current.fields.hook)
    const changed =
      oldText !== data.script.trim() || oldHook !== data.hook.trim()
    let version =
      typeof current.fields.versie === 'number' ? current.fields.versie : 1
    if (changed) {
      const { records: versions } = await ds
        .list(versionsQuery)
        .where((q) => q.script.is(data.id ?? ''))
        .limit(200)
      if (versions.length === 0)
        await ds.create(versionCreate, {
          data: {
            Titel: `${fieldText(current.fields.Titel)} · v${version}`,
            script: { id: data.id },
            versie: version,
            soort: { id: VERSION_SOORT['Geïmporteerd'] },
            tekst: oldText || null,
            hook: oldHook || null,
            door: fieldText(current.fields.auteur) || 'onbekend',
            toelichting: 'Versie van vóór de versiegeschiedenis',
          },
        })
      version =
        Math.max(
          version,
          ...versions.map((v) =>
            typeof v.fields.versie === 'number' ? v.fields.versie : 0,
          ),
        ) + 1
      await ds.create(versionCreate, {
        data: {
          Titel: `${data.titel} · v${version}`,
          script: { id: data.id },
          versie: version,
          soort: { id: VERSION_SOORT[data.soort] },
          tekst: optional(data.script),
          hook: optional(data.hook),
          door: editor,
          toelichting: optional(data.toelichting),
        },
      })
    }
    await ds.update(scriptUpdate, {
      id: data.id,
      data: {
        ...meta,
        ...(changed
          ? {
              hook: optional(data.hook),
              script: optional(data.script),
              versie: version,
            }
          : {}),
      },
    })
    return { id: data.id, version }
  })

/** Move a script to another step of its life cycle (approve, archive, ...). */
export const setScriptStatus = createServerFn({ method: 'POST' })
  .validator(
    z.object({ id: z.string().min(1), status: z.enum(keys(SCRIPT_STATUS)) }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    await ds.update(scriptUpdate, {
      id: data.id,
      data: { Status: { id: SCRIPT_STATUS[data.status] } },
    })
    return { ok: true }
  })

/** A copy of a script as a new concept (version 1 of its own), for a variant. */
export const duplicateScript = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const s = await ds.get(scriptsQuery, { id: data.id })
    if (!s) throw new Error('Script niet gevonden.')
    const klant = linksOf(s.fields.klant)[0]?.id
    if (!klant) throw new Error('Script zonder klant.')
    const title = `${fieldText(s.fields.Titel)} (kopie)`.slice(0, 200)
    const editor = who(context.user)
    const created = await ds.create(scriptCreate, {
      data: {
        Titel: title,
        klant: { id: klant },
        Status: { id: SCRIPT_STATUS.Concept },
        hook: fieldText(s.fields.hook) || null,
        angle: fieldText(s.fields.angle) || null,
        script: fieldText(s.fields.script) || null,
        cta: fieldText(s.fields.cta) || null,
        doelgroep: fieldText(s.fields.doelgroep) || null,
        aanbod: fieldText(s.fields.aanbod) || null,
        hypothese: fieldText(s.fields.hypothese) || null,
        auteur: editor,
        versie: 1,
      },
    })
    await ds.create(versionCreate, {
      data: {
        Titel: `${title} · v1`,
        script: { id: created.id },
        versie: 1,
        soort: { id: VERSION_SOORT['Handmatig aangepast'] },
        tekst: fieldText(s.fields.script) || null,
        hook: fieldText(s.fields.hook) || null,
        door: editor,
        toelichting: `Kopie van ${fieldText(s.fields.Titel)}`,
      },
    })
    return { id: created.id }
  })

/** The version history of one script, newest first. */
export const loadScriptVersions = createServerFn()
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { records } = await ds
      .list(versionsQuery)
      .where((q) => q.script.is(data.id))
      .limit(200)
    return records
      .map((v) => ({
        id: v.id,
        version: typeof v.fields.versie === 'number' ? v.fields.versie : null,
        kind: label(v.fields.soort),
        text: fieldText(v.fields.tekst),
        hook: fieldText(v.fields.hook),
        by: fieldText(v.fields.door),
        note: fieldText(v.fields.toelichting),
        created: dateText(v.fields.Created),
      }))
      .sort((a, b) => (b.version ?? 0) - (a.version ?? 0))
  })

// ── Backlog ──

/** Priority, archive or a note for one Drive video. What is in Drive and what ran stays FITLY OS data. */
export const setBacklogStatus = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      klantId: z.string().min(1),
      fileId: z.string().min(5).max(100),
      bestand: z.string().max(200),
      prioriteit: z.enum(keys(BACKLOG_PRIORITEIT)).nullable().optional(),
      status: z.enum(keys(BACKLOG_STATUS)).optional(),
      notitie: z.string().max(2000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const { records } = await ds
      .list(backlogQuery)
      .where((q) => q.klant.is(data.klantId))
      .where((q) => q.fileId.is(data.fileId))
      .limit(1)
    const values = {
      ...(data.prioriteit !== undefined
        ? {
            prioriteit:
              data.prioriteit === null
                ? null
                : { id: BACKLOG_PRIORITEIT[data.prioriteit] },
          }
        : {}),
      ...(data.status !== undefined
        ? { Status: { id: BACKLOG_STATUS[data.status] } }
        : {}),
      ...(data.notitie !== undefined
        ? { notitie: optional(data.notitie) }
        : {}),
    }
    if (records[0]) {
      await ds.update(backlogUpdate, { id: records[0].id, data: values })
      return { id: records[0].id }
    }
    const created = await ds.create(backlogCreate, {
      data: {
        Bestand: data.bestand,
        klant: { id: data.klantId },
        fileId: data.fileId,
        Status: { id: BACKLOG_STATUS.Actief },
        ...values,
      },
    })
    return { id: created.id }
  })

// ── Test plan ──

const testIn = z.object({
  id: z.string().nullable(),
  klantId: z.string().min(1),
  titel: z.string().trim().min(1).max(200),
  startdatum: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  creative: z.string().max(200),
  bestand: z.string().max(100),
  hypothese: z.string().max(4000),
  variabele: z.enum(keys(TEST_VARIABELE)).nullable(),
  waarom: z.string().max(4000),
  potentie: z.enum(keys(TEST_POTENTIE)).nullable(),
  prioriteit: z.enum(keys(TEST_PRIORITEIT)).nullable(),
  budget: z.number().min(0).max(100000).nullable(),
  criterium: z.string().max(2000),
  evaluatiedatum: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  verantwoordelijke: z.string().max(120),
  status: z.enum(keys(TEST_STATUS)),
})

/** Add a test to the plan (by hand, from the backlog or a creative) or change it. */
export const saveTest = createServerFn({ method: 'POST' })
  .validator(testIn)
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const values = {
      Titel: data.titel,
      klant: { id: data.klantId },
      startdatum: data.startdatum,
      creative: optional(data.creative),
      bestand: optional(data.bestand),
      hypothese: optional(data.hypothese),
      variabele: data.variabele ? { id: TEST_VARIABELE[data.variabele] } : null,
      waarom: optional(data.waarom),
      potentie: data.potentie ? { id: TEST_POTENTIE[data.potentie] } : null,
      prioriteit: data.prioriteit
        ? { id: TEST_PRIORITEIT[data.prioriteit] }
        : null,
      budget: data.budget,
      criterium: optional(data.criterium),
      evaluatiedatum: data.evaluatiedatum,
      verantwoordelijke: optional(data.verantwoordelijke),
      Status: { id: TEST_STATUS[data.status] },
    }
    if (data.id) {
      await ds.update(testUpdate, { id: data.id, data: values })
      return { id: data.id, existing: false }
    }
    // The same creative with the same hypothesis is one test, not two.
    const { records } = await ds
      .list(testsQuery)
      .where((q) => q.klant.is(data.klantId))
      .where((q) => q.Titel.is(data.titel))
      .limit(5)
    const open = records.find(
      (r) => !/Afgerond|Geëvalueerd/.test(label(r.fields.Status) ?? ''),
    )
    if (open) return { id: open.id, existing: true }
    const created = await ds.create(testCreate, { data: values })
    return { id: created.id, existing: false }
  })

export const setTestStatus = createServerFn({ method: 'POST' })
  .validator(
    z.object({ id: z.string().min(1), status: z.enum(keys(TEST_STATUS)) }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    await ds.update(testUpdate, {
      id: data.id,
      data: { Status: { id: TEST_STATUS[data.status] } },
    })
    return { ok: true }
  })

/**
 * Close a test: outcome, whether the hypothesis held, the data behind it, the learning and the next step.
 * The learning is saved in Learnings, linked to the test, so the next advice can use it.
 */
export const evaluateTest = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().min(1),
      klantId: z.string().min(1),
      titel: z.string().max(200),
      creative: z.string().max(200),
      uitkomst: z.string().trim().min(1).max(4000),
      bevestigd: z.enum(keys(TEST_BEVESTIGD)),
      data: z.string().trim().min(1).max(4000),
      learning: z.string().trim().min(1).max(300),
      bewijs: z.enum(keys(EVIDENCE)),
      volgendeStap: z.string().max(2000),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const day = today()
    const learning = await ds.create(learningCreate, {
      data: {
        Titel: data.learning,
        soort: { id: LEARNING_CREATIVE },
        bewijsniveau: { id: EVIDENCE[data.bewijs] },
        tekst: `Test: ${data.titel}\nUitkomst: ${data.uitkomst}\nHypothese bevestigd: ${data.bevestigd}\nData: ${data.data}${data.volgendeStap ? `\nVolgende stap: ${data.volgendeStap}` : ''}`,
        klant: { id: data.klantId },
        creatives: optional(data.creative),
        evaluatie: day,
        historie: `${nlDate(day)} · ${who(context.user)}: vastgelegd uit test "${data.titel}" als ${data.bewijs}.`,
      },
    })
    await ds.update(testUpdate, {
      id: data.id,
      data: {
        Status: { id: TEST_STATUS.Afgerond },
        uitkomst: `${data.uitkomst}\n\nData: ${data.data}${data.volgendeStap ? `\n\nVolgende stap: ${data.volgendeStap}` : ''}`,
        bevestigd: { id: TEST_BEVESTIGD[data.bevestigd] },
        learning: { id: learning.id },
        evaluatiedatum: day,
      },
    })
    return { learningId: learning.id }
  })

// ── Learnings ──

/**
 * Add a learning, or change one. A change never erases the old conclusion: the previous label and text are
 * added to the history with the date, so how a learning grew stays visible.
 */
export const saveLearning = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().nullable(),
      klantId: z.string().min(1),
      titel: z.string().trim().min(1).max(300),
      tekst: z.string().max(6000),
      bewijs: z.enum(keys(EVIDENCE)),
      creatives: z.string().max(300),
      relevantie: z.string().max(2000),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const day = today()
    const editor = who(context.user)
    if (!data.id) {
      const created = await ds.create(learningCreate, {
        data: {
          Titel: data.titel,
          soort: { id: LEARNING_CREATIVE },
          bewijsniveau: { id: EVIDENCE[data.bewijs] },
          tekst: optional(data.tekst),
          klant: { id: data.klantId },
          creatives: optional(data.creatives),
          relevantie: optional(data.relevantie),
          evaluatie: day,
          historie: `${nlDate(day)} · ${editor}: aangemaakt als ${data.bewijs}.`,
        },
      })
      return { id: created.id }
    }
    const cur = await ds.get(learningsQuery, { id: data.id })
    if (!cur) throw new Error('Learning niet gevonden.')
    const oldLabel = label(cur.fields.bewijsniveau) ?? 'zonder label'
    const oldText = fieldText(cur.fields.tekst)
    const oldTitle = fieldText(cur.fields.Titel)
    const notes: string[] = []
    if (oldLabel !== data.bewijs)
      notes.push(`bewijs ${oldLabel} → ${data.bewijs}`)
    if (oldTitle !== data.titel) notes.push(`was: "${oldTitle}"`)
    if (oldText !== data.tekst.trim())
      notes.push(`vorige tekst: "${oldText.slice(0, 600)}"`)
    const history = fieldText(cur.fields.historie)
    await ds.update(learningUpdate, {
      id: data.id,
      data: {
        Titel: data.titel,
        bewijsniveau: { id: EVIDENCE[data.bewijs] },
        tekst: optional(data.tekst),
        creatives: optional(data.creatives),
        relevantie: optional(data.relevantie),
        evaluatie: day,
        historie: notes.length
          ? `${history ? `${history}\n` : ''}${nlDate(day)} · ${editor}: ${notes.join('; ')}`
          : history || null,
      },
    })
    return { id: data.id }
  })

// ── Weekly Intelligence ──

/**
 * Content progress for one client's week: the content advice, open and live tests, the tests whose
 * evaluation date has passed, tests closed in the last 14 days and scripts still in progress.
 */
export const loadContentPulse = createServerFn()
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const c = await loadContentClient({ data: { slug: data.slug } })
    if (c === null)
      return {
        found: false,
        advice: null,
        nextAction: null,
        open: 0,
        live: 0,
        due: [],
        recent: [],
        scriptsInProgress: 0,
      }
    type Advice = { kind?: string; nextAction?: string }
    let advice: Advice | null = null
    try {
      advice = c.content
        ? ((JSON.parse(c.content) as { advice?: Advice }).advice ?? null)
        : null
    } catch {
      advice = null
    }
    const day = today()
    const closed = /Afgerond|Geëvalueerd/
    const open = c.tests.filter((t) => !closed.test(t.status ?? ''))
    const since = new Date(Date.now() - 14 * 86_400_000)
      .toISOString()
      .slice(0, 10)
    return {
      found: true,
      advice: advice?.kind ?? null,
      nextAction: advice?.nextAction ?? null,
      open: open.length,
      live: open.filter((t) => t.status === 'Live').length,
      due: open
        .filter((t) => t.evaluationDate && t.evaluationDate.slice(0, 10) <= day)
        .map((t) => ({
          id: t.id,
          title: t.title,
          evaluationDate: t.evaluationDate,
        })),
      recent: c.tests
        .filter(
          (t) =>
            closed.test(t.status ?? '') &&
            (t.evaluationDate ?? '').slice(0, 10) >= since,
        )
        .map((t) => ({
          id: t.id,
          title: t.title,
          confirmed: t.confirmed,
          learning: t.learning,
        })),
      scriptsInProgress: c.scripts.filter((s) =>
        /Concept|Goedgekeurd|Filmdag gepland|In montage/.test(s.status ?? ''),
      ).length,
    }
  })
