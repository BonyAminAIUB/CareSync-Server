import { getDB } from "../../config/db.js";

const col = () => getDB().collection("contact");

export function insertContactTicket(doc) {
  return col().insertOne(doc);
}
