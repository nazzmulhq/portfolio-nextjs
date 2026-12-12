export interface OfbizBlueprintStep {
    table: string;
    domainKey: string;
}

export interface OfbizBlueprint {
    num: number;
    title: string;
    description: string;
    steps: OfbizBlueprintStep[];
}

export interface OfbizCluster {
    label: string;
    tables: string[];
    raw: string;
}

export interface OfbizWorkflow {
    title: string;
    detail: string;
}

export interface OfbizDecision {
    title: string;
    detail: string;
}

export interface OfbizDomainStats {
    tables: number;
    columns: number;
    populatedTables: number;
    liveRows: number;
    totalBytes: number;
    fksOut: number;
    fksIn: number;
    indexes: number;
}

export interface OfbizTopTablePreview {
    name: string;
    rows: number;
    fksInCount: number;
    columnCount: number;
}

export interface OfbizDomainMeta {
    key: string;
    index: number;
    titleBn: string;
    englishDomain: string;
    modelFile: string;
    summary: string;
    tableCount: number;
    columnCount: number;
    populatedTables: number;
    liveRows: number;
    totalBytes: number;
    fksOut: number;
    fksIn: number;
    indexes: number;
    clustersCount: number;
    topTables: OfbizTopTablePreview[];
}

export interface OfbizFkOut {
    name: string;
    cols: string[];
    refTable: string;
    refDomain: string;
    refCols: string[];
    onDelete: string;
    onUpdate: string;
    definition: string;
}

export interface OfbizFkIn {
    name: string;
    fromTable: string;
    fromDomain: string;
    fromCols: string[];
    refCols: string[];
}

export interface OfbizIndex {
    name: string;
    cols: string[];
    unique: boolean;
    method: string;
    definition: string;
}

export interface OfbizFieldFk {
    refTable: string;
    refDomain: string;
    refCol: string;
}

export interface OfbizField {
    name: string;
    pgType: string;
    nullable: boolean;
    pk: boolean;
    defaultVal: string | null;
    fks: OfbizFieldFk[];
    whyExists: string;
    businessMeaning: string;
    constraints: string;
}

export interface OfbizTableLiveStats {
    rows: number;
    totalBytes: number;
    tableBytes: number;
    indexBytes: number;
    prettySize: string;
    pkName?: string | null;
    pkCols: string[];
    columnCount: number;
    indexCount: number;
    fksOutCount: number;
    fksInCount: number;
}

export interface OfbizTableDetail {
    num: number;
    name: string;
    modelClass: string;
    domainKey: string;
    domainTitle: string;
    classification: string;
    classificationShort: string;
    pkPattern: string;
    lifecycle: string;
    purpose: string;
    whyNeeded: string;
    useCases: string[];
    archNote: string;
    live: OfbizTableLiveStats;
    fksOut: OfbizFkOut[];
    fksIn: OfbizFkIn[];
    indexes: OfbizIndex[];
    fields: OfbizField[];
}

export interface OfbizTableSummary {
    num: number;
    name: string;
    modelClass: string;
    classificationShort: string;
    pkCols: string[];
    columnCount: number;
    rows: number;
    totalBytes: number;
    prettySize: string;
    fksOutCount: number;
    fksInCount: number;
    indexCount: number;
    purpose: string;
}

export interface OfbizDomainData {
    key: string;
    index: number;
    titleBn: string;
    englishDomain: string;
    modelFile: string;
    summary: string;
    clusters: OfbizCluster[];
    workflows: OfbizWorkflow[];
    decisions: OfbizDecision[];
    seedCodesRaw: string;
    mermaid: string;
    importantNote: string;
    stats: OfbizDomainStats;
    tableSummaries: OfbizTableSummary[];
    tables: OfbizTableDetail[];
}

export interface OfbizSearchEntry {
    num: number;
    t: string;
    m: string;
    d: string;
    dt: string;
    c: string;
    r: number;
    b: number;
    k: number;
    o: number;
    i: number;
    x: number;
    p: string;
}

export interface OfbizCompactSearchEntry {
    t: string;
    m: string;
    d: string;
    dt: string;
    r: number;
    k: number;
}

export interface OfbizLiveSnapshots {
    databaseSummary: {
        connectionName: string;
        database: string;
        schema: string;
        totalTables: number;
        populatedTables: number;
        emptyTables: number;
        totalLiveRows: number;
        totalColumns: number;
        uniqueColumnNames: number;
        totalForeignKeys: number;
        totalIndexes: number;
        totalMb: number;
        totalBytes: number;
    };
    productStores: {
        product_store_id: string;
        store_name: string;
        company_name: string;
        title: string;
        default_currency_uom_id: string;
        inventory_facility_id: string;
    }[];
    facilities: {
        facility_id: string;
        facility_type_id: string;
        facility_name: string;
        owner_party_id: string;
        default_inventory_item_type_id: string;
    }[];
    partyTypes: {
        party_type_id: string;
        parent_type_id: string | null;
        has_table: string;
        description: string;
    }[];
    productTypeCounts: { type: string; count: number }[];
    sampleProducts: {
        product_id: string;
        product_type_id: string;
        product_name: string;
        is_virtual: string | null;
        is_variant: string | null;
    }[];
    orderStatusCounts: { status_id: string; count: number }[];
    acctgTransCounts: { acctg_trans_type_id: string; count: number }[];
    glAccountClasses: {
        gl_account_class_id: string;
        parent_class_id: string | null;
        description: string;
    }[];
    uomCounts: { uom_type_id: string; count: number }[];
    geoCounts: { geo_type_id: string; count: number }[];
    categoryCounts: { product_category_type_id: string; count: number }[];
    contentCounts: { content_type_id: string; count: number }[];
    statusTransitionsSample: {
        status_id: string;
        status_id_to: string;
        transition_name: string;
    }[];
    securityGroupsSample: {
        group_id: string;
        group_name: string;
        description: string;
    }[];
}

export interface OfbizMeta {
    summary: OfbizLiveSnapshots["databaseSummary"];
    blueprints: OfbizBlueprint[];
    domains: OfbizDomainMeta[];
    topPopulated: {
        name: string;
        domainKey: string;
        modelClass: string;
        rows: number;
        bytes: number;
        columns: number;
    }[];
    topHubs: {
        name: string;
        domainKey: string;
        modelClass: string;
        incomingFks: number;
        outgoingFks: number;
        rows: number;
        columns: number;
    }[];
    liveSnapshots: OfbizLiveSnapshots;
    tableToDomain: Record<string, string>;
    searchIndex: OfbizSearchEntry[];
}
