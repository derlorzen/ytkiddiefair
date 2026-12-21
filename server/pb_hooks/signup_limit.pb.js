/// <reference path="../pb_data/types.d.ts" />
// Registrierung begrenzen: KK_MAX_USERS=1 erlaubt genau ein Elternkonto. Weitere Eltern kommen per
// Einladungscode dazu (family.pb.js) – das zählt nicht gegen die Grenze.
// 0 oder leer = keine Begrenzung. Superuser können immer Konten anlegen.
onRecordCreateRequest((e) => {
  const max = parseInt($os.getenv("KK_MAX_USERS") || "0", 10);
  if (max > 0 && !e.hasSuperuserAuth()) {
    const count = $app.countRecords("users");
    if (count >= max) {
      throw new BadRequestError("Die Registrierung ist geschlossen.");
    }
  }
  e.next();
}, "users");
