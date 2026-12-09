import { CalendarDays, Clock, Download, FileText, Hash, Lock, Phone, Share2, Smartphone, Star } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Linking, Share, View } from "react-native";
import { apiUrl } from "../api/client";
import { examsApi } from "../api/endpoints";
import { Badge, Button, Card, Chip, ChipRow, EmptyState, Field, H1, Input, Row, Screen, Sheet, Skeleton, T, toast } from "../components/ui";
import { examTypeLabel, formatDuree, univNiveauLabel } from "../config/curriculum";
import { useApp } from "../context/AppContext";
import { NETWORKS, payPayment } from "../lib/payment";
import { localStore } from "../lib/storage";

export default function ExamDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const { colors, user } = useApp();
  const [exam, setExam] = useState(undefined);
  const [fav, setFav] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const [access, setAccess] = useState(null);
  const [needPay, setNeedPay] = useState(false);
  const [opening, setOpening] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState("MTN");

  useEffect(() => {
    examsApi
      .get(id)
      .then((e) => {
        setExam(e);
        setAccess(e.access ?? null);
        navigation.setOptions({ title: `${e.matiere} ${e.annee}` });
      })
      .catch(() => setExam(null));
    localStore.favorites().then((f) => setFav(f.some((e) => e.id === id)));
  }, [id, navigation]);

  const openExam = useCallback(async () => {
    setOpening(true);
    try {
      const res = await examsApi.access(id);
      setPdfUrl(apiUrl(res.pdf_url));
      setAccess(res);
      setNeedPay(false);
    } catch (e) {
      if (e.status === 402) {
        setNeedPay(true);
        setAccess(e.data);
      } else if (e.status === 401) toast.error("Connecte-toi pour accéder à cette épreuve.");
      else toast.error(e.message);
    } finally {
      setOpening(false);
    }
  }, [id]);

  useEffect(() => {
    if (exam?.access?.unlocked) openExam();
  }, [exam, openExam]);

  const confirmPay = async () => {
    setPaying(true);
    try {
      const payment = await examsApi.unlock(id);
      await payPayment(payment, { phone, network });
      toast.success("Paiement confirmé !");
      setPayOpen(false);
      setPhone("");
      await openExam();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setPaying(false);
    }
  };

  if (exam === undefined)
    return (
      <Screen>
        <Skeleton height={34} />
        <Skeleton height={18} style={{ width: "50%" }} />
        <Skeleton height={220} />
      </Screen>
    );
  if (!exam)
    return (
      <Screen>
        <EmptyState icon={FileText} title="Épreuve introuvable" />
      </Screen>
    );

  const info = access ?? exam.access ?? {};
  const freeLeft = info.free_left ?? 0;
  const freeLimit = info.free_limit ?? 0;
  const price = info.price ?? 50;
  const Info = ({ icon: Icon, label }) => (
    <Row gap={6}>
      <Icon size={15} color={colors.mutedForeground} />
      <T size={13.5} muted>{label}</T>
    </Row>
  );

  return (
    <Screen>
      <Row gap={6} wrap>
        <Badge label={examTypeLabel(exam.exam_type)} />
        {exam.exam_type === "UNIV" && exam.niveau ? <Badge label={univNiveauLabel(exam.niveau)} tone="secondary" /> : null}
        {exam.serie ? <Badge label={`Série ${exam.serie}`} tone="accent" /> : null}
        {exam.session ? <Badge label={exam.session} tone="info" /> : null}
      </Row>
      <H1>{exam.titre || exam.matiere}</H1>
      <View style={{ gap: 8 }}>
        <Info icon={FileText} label={exam.matiere} />
        <Info icon={CalendarDays} label={`Session ${exam.annee}`} />
        {exam.duree_minutes ? <Info icon={Clock} label={`Durée : ${formatDuree(exam.duree_minutes)}`} /> : null}
        {exam.coefficient ? <Info icon={Hash} label={`Coefficient ${exam.coefficient}`} /> : null}
        {exam.filiere ? <Info icon={FileText} label={exam.filiere} /> : null}
      </View>

      {pdfUrl ? (
        <Card glow style={{ alignItems: "center", gap: 12, paddingVertical: 24 }}>
          <FileText size={40} color={colors.primary} />
          <T center muted size={14}>Le sujet s'ouvre dans le lecteur PDF de ton téléphone.</T>
          <Button title="Ouvrir le sujet (PDF)" icon={Download} block onPress={() => Linking.openURL(pdfUrl).catch(() => toast.error("Impossible d'ouvrir le PDF"))} />
        </Card>
      ) : (
        <Card glow style={{ alignItems: "center", gap: 12, paddingVertical: 24 }}>
          <Lock size={36} color={colors.primary} />
          <T weight="800" center size={16}>
            {!user ? "Connecte-toi pour télécharger" : freeLeft > 0 && !needPay ? "Téléchargement gratuit" : "Épreuve payante"}
          </T>
          <T muted center size={13.5}>
            {!user
              ? "Crée un compte gratuit : tes 5 premières épreuves sont offertes, ensuite 50 F par épreuve."
              : freeLeft > 0 && !needPay
                ? `Il te reste ${freeLeft} téléchargement${freeLeft > 1 ? "s" : ""} gratuit${freeLeft > 1 ? "s" : ""} sur ${freeLimit}.`
                : `Cette épreuve coûte ${price} F. Le paiement se fait par Mobile Money.`}
          </T>
          {!user ? (
            <Button title="Se connecter" block onPress={() => navigation.navigate("Auth")} />
          ) : freeLeft > 0 && !needPay ? (
            <Button title={`Télécharger (gratuit · ${freeLeft}/${freeLimit})`} icon={Download} block loading={opening} onPress={openExam} />
          ) : (
            <Button title={`Payer ${price} F et télécharger`} icon={Smartphone} block onPress={() => setPayOpen(true)} />
          )}
        </Card>
      )}

      <Row wrap>
        <Button
          title={fav ? "Dans mes favoris" : "Ajouter aux favoris"}
          variant="secondary"
          icon={Star}
          onPress={async () => {
            const on = await localStore.toggleFavorite({
              id: exam.id,
              titre: exam.titre,
              matiere: exam.matiere,
              annee: exam.annee,
              exam_type: exam.exam_type,
              serie: exam.serie,
              session: exam.session,
              duree_minutes: exam.duree_minutes,
            });
            setFav(on);
            toast.success(on ? "Ajouté aux favoris" : "Retiré des favoris");
          }}
        />
        <Button title="Partager" variant="outline" icon={Share2} onPress={() => Share.share({ message: `${exam.titre} — ${apiUrl(exam.pdf_url)}` })} />
      </Row>

      <Sheet
        open={payOpen}
        onClose={() => !paying && setPayOpen(false)}
        title="Paiement Mobile Money"
        footer={
          <>
            <Button title="Annuler" variant="ghost" disabled={paying} onPress={() => setPayOpen(false)} />
            <Button title="Valider le paiement" icon={Smartphone} loading={paying} disabled={phone.replace(/\D/g, "").length < 10} onPress={confirmPay} />
          </>
        }
      >
        <T muted size={13.5}>
          Une demande de validation sera envoyée sur ton téléphone. <T weight="800">{price} F CFA</T> seront débités après ta confirmation.
        </T>
        <Field label="Numéro Mobile Money (10 chiffres)">
          <Input icon={Phone} keyboardType="number-pad" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))} placeholder="0166000000" />
        </Field>
        <Field label="Réseau">
          <ChipRow>
            {NETWORKS.map((n) => (
              <Chip key={n.value} label={n.label} active={network === n.value} onPress={() => setNetwork(n.value)} />
            ))}
          </ChipRow>
        </Field>
      </Sheet>
    </Screen>
  );
}
