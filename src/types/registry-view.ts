// The generic view of a farmer's registry data, built by the backend
// (oan_a2c/api/v1/consent/registry_view.py) from the stored composite farmer-profile message.
// Nothing here names a scope or field: whatever the registries returned is listed.

export interface RegistryViewField {
  key: string;
  label: string;
  value: string;
  sensitive: boolean;
}

export interface RegistryViewSection {
  key: string;
  title: string;
  fields: RegistryViewField[];
}

export interface RegistryViewColumn {
  key: string;
  label: string;
  sensitive: boolean;
}

export interface RegistryViewTable {
  key: string;
  title: string;
  columns: RegistryViewColumn[];
  rows: Record<string, string>[];
}

export interface RegistryViewRegister {
  title: string;
  status: string | null;
  sections: RegistryViewSection[];
  tables: RegistryViewTable[];
}

export interface RegistryViewRegistry {
  code: string;
  title: string;
  registers: RegistryViewRegister[];
}

export interface RegistryViewWarning {
  system: string | null;
  code: string | null;
  message: string | null;
}

export interface RegistryView {
  registries: RegistryViewRegistry[];
  warnings: RegistryViewWarning[];
}
