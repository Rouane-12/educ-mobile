import { useFocusEffect } from "@react-navigation/native";
import { BookOpen, CalendarDays, ChevronRight, Clock, FilePlus2, GraduationCap, Layers, RotateCcw, School, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { examsApi } from "../api/endpoints";
import { FadeIn, IconBadge } from "../components/brand";
import { Badge, Button, Card, Chip, ChipRow, EmptyState, Input, Segmented, Sheet, Skeleton, T } from "../components/ui";
import { ANNEES, BAC_SERIES, UNIV_FILIERES, UNIV_NIVEAUX, formatDuree, matieresFor, univNiveauLabel } from "../config/curriculum";
import { useApp } from "../context/AppContext";
import { alpha, GUTTER, radius } from "../theme";

const cache = new Map();

export function ExamCard({ exam, onPress, index = 0 }) {
  const { colors } = useApp();
  const isBepc = exam.exam_type === "BEPC";
  const isUniv = exam.exam_type === "UNIV";
  return (
    <FadeIn delay={Math.min(index * 40, 320)} from={12}>
      <Card onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
        <IconBadge icon={isBepc ? School : isUniv ? Layers : GraduationCap} tone={isBepc ? "secondary" : isUniv ? "accent" : "primary"} size={46} />
        <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
          <T size={15.5} weight="800" numberOfLines={2}>{exam.matiere}</T>
          {exam.titre && exam.titre !== exam.matiere ? (
            <T size={12.5} muted numberOfLines={1}>{exam.titre}</T>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {isUniv && exam.niveau ? <Badge label={univNiveauLabel(exam.niveau)} tone="secondary" /> : null}
            {exam.serie ? <Badge label={`Série ${exam.serie}`} tone="accent" /> : null}
            {exam.session ? <Badge label={exam.session} tone="info" /> : null}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <CalendarDays size={12} color={colors.mutedForeground} />
              <T size={12.5} muted>{exam.annee}</T>
            </View>
            {exam.duree_minutes ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Clock size={12} color={colors.mutedForeground} />
                <T size={12.5} muted>{formatDuree(exam.duree_minutes)}</T>
              </View>
            ) : null}
          </View>
        </View>
        <ChevronRight size={18} color={colors.mutedForeground} />
      </Card>
    </FadeIn>
  );
}

function ActiveFilter({ label, onClear }) {
  const { colors } = useApp();
  return (
    <Pressable
      onPress={onClear}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 12, paddingRight: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: alpha(colors.primary, 0.14), borderWidth: 1, borderColor: alpha(colors.primary, 0.4), maxWidth: "100%" }}
    >
      <Text numberOfLines={1} style={{ color: colors.primary, fontSize: 12.5, fontWeight: "700", flexShrink: 1 }}>{label}</Text>
      <X size={14} color={colors.primary} />
    </Pressable>
  );
}

export default function ExamsScreen({ navigation, route }) {
  const { colors } = useApp();
  const [examType, setExamType] = useState(route.params?.examType ?? "BAC");
  const [data, setData] = useState(() => cache.get(examType) ?? null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [serie, setSerie] = useState("");
  const [matiere, setMatiere] = useState("");
  const [annee, setAnnee] = useState("");
  const [niveau, setNiveau] = useState("");
  const [filiere, setFiliere] = useState("");
  const [sheet, setSheet] = useState(false);
  const fixed = Boolean(route.params?.fixed);
  const isUniv = examType === "UNIV";

  useEffect(() => {
    if (route.params?.examType) setExamType(route.params.examType);
  }, [route.params?.examType]);

  const load = useCallback(async () => {
    try {
      const d = await examsApi.list({ type: examType });
      cache.set(examType, d);
      setData(d);
    } catch {
      setData((x) => x ?? []);
    }
  }, [examType]);

  useEffect(() => {
    setData(cache.get(examType) ?? null);
    setSerie("");
    setMatiere("");
    setNiveau("");
    setFiliere("");
    load();
  }, [examType, load]);
  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({ title: fixed ? (isUniv ? "Épreuves universitaires" : `Épreuves du ${examType}`) : `Épreuves ${examType}` });
    }, [navigation, examType, fixed, isUniv]),
  );

  const matieres = useMemo(() => {
    if (isUniv) return Array.from(new Set((data ?? []).map((e) => e.matiere))).sort();
    return matieresFor(examType, serie || null);
  }, [isUniv, data, examType, serie]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? []).filter(
      (e) =>
        (!serie || e.serie === serie) &&
        (!matiere || e.matiere === matiere) &&
        (!annee || String(e.annee) === annee) &&
        (!niveau || e.niveau === niveau) &&
        (!filiere || e.filiere === filiere) &&
        (!needle || `${e.titre} ${e.matiere} ${e.serie ?? ""} ${e.filiere ?? ""} ${e.annee}`.toLowerCase().includes(needle)),
    );
  }, [data, q, serie, matiere, annee, niveau, filiere]);
  const nbFilters = [serie, matiere, annee, niveau, filiere].filter(Boolean).length;
  const reset = () => {
    setQ("");
    setSerie("");
    setMatiere("");
    setAnnee("");
    setNiveau("");
    setFiliere("");
  };

  const ready = !isUniv || Boolean(niveau);

  const header = (
    <View style={{ gap: 12, paddingBottom: 6 }}>
      {fixed ? (
        <FadeIn>
          <LinearGradient
            colors={[alpha(colors.primary, 0.26), alpha(colors.secondary, 0.08), colors.card]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: radius.xl, padding: 18, gap: 8, borderWidth: 1, borderColor: colors.border }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IconBadge icon={isUniv ? Layers : examType === "BAC" ? GraduationCap : School} size={44} />
              <View style={{ flex: 1 }}>
                <T size={12} weight="800" color={colors.primary}>
                  {isUniv ? "ENSEIGNEMENT SUPÉRIEUR" : examType === "BAC" ? "BACCALAURÉAT" : "BREVET D'ÉTUDES DU PREMIER CYCLE"}
                </T>
                <T size={22} weight="800">{isUniv ? "Épreuves universitaires" : `Épreuves du ${examType}`}</T>
              </View>
            </View>
            <T size={13.5} muted>
              {isUniv
                ? "Choisis d'abord ton niveau (L1 à M2) puis ta filière. Tes 5 premières épreuves sont gratuites, ensuite 50 F par épreuve."
                : examType === "BAC"
                  ? `Les anciennes épreuves du BAC béninois pour les ${BAC_SERIES.length} séries : générales (A1, A2, B, C, D), techniques (E, F1 à F4) et tertiaires (G1, G2, G3).`
                  : "Communication écrite, Lecture, Anglais, Mathématiques, PCT, SVT, Histoire-Géographie : toutes les épreuves du BEPC."}
            </T>
            <Button title={isUniv ? "Ajouter une épreuve universitaire" : `Ajouter une épreuve ${examType}`} icon={FilePlus2} onPress={() => navigation.navigate("Ajouter", { examType })} />
          </LinearGradient>
        </FadeIn>
      ) : (
        <Segmented
          options={[
            { value: "BAC", label: "BAC", icon: GraduationCap },
            { value: "BEPC", label: "BEPC", icon: School },
            { value: "UNIV", label: "Université", icon: Layers },
          ]}
          value={examType}
          onChange={setExamType}
        />
      )}

      {isUniv ? (
        <View style={{ gap: 8 }}>
          <T size={13} weight="800" muted>NIVEAU</T>
          <ChipRow>
            {UNIV_NIVEAUX.map((n) => (
              <Chip
                key={n.code}
                label={n.label}
                active={niveau === n.code}
                onPress={() => {
                  setNiveau(n.code);
                  setFiliere("");
                  setMatiere("");
                }}
              />
            ))}
          </ChipRow>
          {niveau ? (
            <>
              <T size={13} weight="800" muted>FILIÈRE</T>
              <ChipRow>
                <Chip label="Toutes" active={!filiere} onPress={() => setFiliere("")} />
                {UNIV_FILIERES.map((f) => (
                  <Chip key={f} label={f} active={filiere === f} onPress={() => setFiliere(f)} />
                ))}
              </ChipRow>
            </>
          ) : null}
        </View>
      ) : null}

      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Input icon={Search} value={q} onChangeText={setQ} placeholder={`Rechercher (${examType})…`} returnKeyType="search" />
        </View>
        <Pressable
          onPress={() => setSheet(true)}
          accessibilityLabel="Filtres"
          style={({ pressed }) => ({ height: 48, paddingHorizontal: 14, borderRadius: radius.md, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: nbFilters ? colors.primary : colors.borderStrong, backgroundColor: pressed ? colors.surfaceHover : nbFilters ? alpha(colors.primary, 0.12) : colors.surface })}
        >
          <SlidersHorizontal size={18} color={nbFilters ? colors.primary : colors.foreground} />
          <Text style={{ color: nbFilters ? colors.primary : colors.foreground, fontWeight: "700", fontSize: 14 }}>Filtres</Text>
          {nbFilters ? (
            <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
              <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{nbFilters}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {nbFilters ? (
        <ChipRow>
          {niveau ? <ActiveFilter label={univNiveauLabel(niveau)} onClear={() => { setNiveau(""); setFiliere(""); }} /> : null}
          {filiere ? <ActiveFilter label={filiere} onClear={() => setFiliere("")} /> : null}
          {serie ? <ActiveFilter label={`Série ${serie}`} onClear={() => setSerie("")} /> : null}
          {matiere ? <ActiveFilter label={matiere} onClear={() => setMatiere("")} /> : null}
          {annee ? <ActiveFilter label={annee} onClear={() => setAnnee("")} /> : null}
        </ChipRow>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <T size={13} muted style={{ flexShrink: 1 }}>
          {data && ready ? `${filtered.length} épreuve${filtered.length > 1 ? "s" : ""}` : "Chargement…"}
        </T>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {q || nbFilters ? <Button title="Effacer" size="sm" variant="ghost" icon={RotateCcw} onPress={reset} /> : null}
          <Button title="Ajouter" size="sm" variant="secondary" icon={FilePlus2} onPress={() => navigation.navigate("Ajouter", { examType })} />
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={data && ready ? filtered : []}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={{ padding: GUTTER, gap: 10, paddingBottom: 40 }}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        renderItem={({ item, index }) => <ExamCard exam={item} index={index} onPress={() => navigation.navigate("ExamDetail", { id: item.id })} />}
        ListEmptyComponent={
          data === null ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={96} />
              ))}
            </View>
          ) : isUniv && !niveau ? (
            <EmptyState icon={GraduationCap} title="Choisis d'abord ton niveau">
              Sélectionne une année (L1 à M2) pour afficher les épreuves disponibles.
            </EmptyState>
          ) : (
            <EmptyState icon={BookOpen} title="Aucune épreuve trouvée">
              {q || nbFilters ? "Change les filtres ou la recherche." : "La bibliothèque se remplit grâce à la communauté. Ajoute une épreuve depuis le menu Plus."}
            </EmptyState>
          )
        }
      />

      {}
      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Filtrer les épreuves"
        footer={
          <>
            <Button title="Effacer" variant="ghost" icon={RotateCcw} onPress={() => { setSerie(""); setMatiere(""); setAnnee(""); setNiveau(""); setFiliere(""); }} />
            <Button title={`Voir ${filtered.length} épreuve${filtered.length > 1 ? "s" : ""}`} onPress={() => setSheet(false)} />
          </>
        }
      >
        {examType === "BAC" && (
          <View style={{ gap: 8 }}>
            <T size={13} weight="800" muted>SÉRIE</T>
            <ChipRow>
              <Chip label="Toutes" active={!serie} onPress={() => setSerie("")} />
              {BAC_SERIES.map((s) => (
                <Chip
                  key={s.code}
                  label={s.code}
                  active={serie === s.code}
                  onPress={() => {
                    setSerie(s.code);
                    if (matiere && !matieresFor(examType, s.code).includes(matiere)) setMatiere("");
                  }}
                />
              ))}
            </ChipRow>
          </View>
        )}
        {isUniv && (
          <View style={{ gap: 8 }}>
            <T size={13} weight="800" muted>NIVEAU</T>
            <ChipRow>
              {UNIV_NIVEAUX.map((n) => (
                <Chip key={n.code} label={n.label} active={niveau === n.code} onPress={() => { setNiveau(n.code); setFiliere(""); setMatiere(""); }} />
              ))}
            </ChipRow>
          </View>
        )}
        {isUniv && niveau && (
          <View style={{ gap: 8 }}>
            <T size={13} weight="800" muted>FILIÈRE</T>
            <ChipRow>
              <Chip label="Toutes" active={!filiere} onPress={() => setFiliere("")} />
              {UNIV_FILIERES.map((f) => (
                <Chip key={f} label={f} active={filiere === f} onPress={() => setFiliere(f)} />
              ))}
            </ChipRow>
          </View>
        )}
        <View style={{ gap: 8 }}>
          <T size={13} weight="800" muted>MATIÈRE</T>
          <ChipRow>
            <Chip label="Toutes" active={!matiere} onPress={() => setMatiere("")} />
            {matieres.map((m) => (
              <Chip key={m} label={m} active={matiere === m} onPress={() => setMatiere(m)} />
            ))}
          </ChipRow>
        </View>
        <View style={{ gap: 8 }}>
          <T size={13} weight="800" muted>ANNÉE</T>
          <ChipRow>
            <Chip label="Toutes" active={!annee} onPress={() => setAnnee("")} />
            {ANNEES.map((a) => (
              <Chip key={a} label={String(a)} active={annee === String(a)} onPress={() => setAnnee(String(a))} />
            ))}
          </ChipRow>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
