import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import { ArtifactWithDataRefinanceOrderReport } from "src/gen";

Font.registerEmojiSource({
  format: "png",
  url: "https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/72x72/",
});

// Styles
const styles = StyleSheet.create({
  page: {
    padding: 60,
    fontSize: 12,
    color: "#FFF",
    lineHeight: 1.6,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: 700,
    marginBottom: 24,
    color: "#111",
    textAlign: "center",
  },
  section: {
    marginBottom: 36,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    marginBottom: 9,
    color: "#111",
  },
  result: {
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 4,
    flexDirection: "row",
  },
  resultPositive: {
    color: "#2B8A3E",
  },
  resultWarning: {
    color: "#D9480F",
  },
  reason: {
    color: "#495057",
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 2,
  },
  label: {
    fontWeight: 600,
    color: "#495057",
    marginRight: 4,
  },
  value: {
    color: "#212529",
  },
  subtitle: {
    fontWeight: 600,
    marginTop: 6,
    marginBottom: 2,
    color: "#333",
    textDecoration: "underline",
  },
});

// Shared components
const Entry = ({ title, value }: { title: string; value: string }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{title}:</Text>
    <Text style={styles.value}>{value}</Text>
  </View>
);

const SectionHeading = ({ children }: { children: string }) => (
  <Text style={styles.title}>{children}</Text>
);

const ResultBanner = ({
  result,
  reason,
}: {
  result: string;
  reason: string;
}) => {
  const isPositive = /match|matching|no conflicts/i.test(result);
  const emoji = isPositive ? "✅" : "⚠️";
  const colorStyle = isPositive ? styles.resultPositive : styles.resultWarning;
  return (
    <>
      <View style={styles.result}>
        <Text style={colorStyle}>
          {emoji} {result}
        </Text>
      </View>
      <Text style={styles.reason}>{reason}</Text>
    </>
  );
};

// Per-section components
const NamesSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["names"];
}) => (
  <View style={styles.section}>
    <SectionHeading>Names</SectionHeading>
    <ResultBanner {...data.analysis} />
    <Entry title="Order" value={data.order} />
    <Entry title="Report" value={data.report} />
    <Entry title="Deed" value={data.deed} />
  </View>
);

const AddressesSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["addresses"];
}) => (
  <View style={styles.section}>
    <SectionHeading>Addresses</SectionHeading>
    <ResultBanner {...data.analysis} />
    <Entry title="Order" value={data.order} />
    <Entry title="Report" value={data.report} />
    <Entry title="Deed" value={data.deed} />
  </View>
);

const CountiesSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["counties"];
}) => (
  <View style={styles.section} wrap={false}>
    <SectionHeading>Counties</SectionHeading>
    <ResultBanner {...data.analysis} />
    <Entry title="Order" value={data.order} />
    <Entry title="Report" value={data.report} />
    <Entry title="Deed" value={data.deed} />
  </View>
);

const LegalDescriptionSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["legal_description"];
}) => (
  <View style={styles.section} wrap={false}>
    <SectionHeading>Legal Description</SectionHeading>
    <ResultBanner {...data.analysis} />
    <Entry title="Report" value={data.report} />
    <Entry title="Deed" value={data.deed} />
  </View>
);

const CurrentDeedSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["current_deed"];
}) => (
  <View style={styles.section} wrap={false}>
    <SectionHeading>Current Deed</SectionHeading>
    <ResultBanner {...data.analysis} />

    <Text style={styles.subtitle}>Deed History</Text>
    <Entry title="Recipient" value={data.deed_history.recipient} />
    <Entry title="Grantor" value={data.deed_history.grantor} />
    <Entry title="Date" value={data.deed_history.date} />
    <Entry title="Book/Page" value={data.deed_history.book_page} />

    <Text style={styles.subtitle}>Deed</Text>
    <Entry title="Recipient" value={data.deed.recipient} />
    <Entry title="Grantor" value={data.deed.grantor} />
    <Entry title="Date" value={data.deed.date} />
    <Entry title="Book/Page" value={data.deed.book_page} />
  </View>
);

const JudgementsSection = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"]["judgements"];
}) => (
  <View style={styles.section} wrap={false}>
    <SectionHeading>Judgements</SectionHeading>
    <ResultBanner {...data.analysis} />
  </View>
);

// Final export
export const RefinanceOrderReport = ({
  data,
}: {
  data: ArtifactWithDataRefinanceOrderReport["data"];
}) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <Text style={styles.mainTitle}>{data.meta.title} QC</Text>
      <NamesSection data={data.names} />
      <AddressesSection data={data.addresses} />
      <CountiesSection data={data.counties} />
      <LegalDescriptionSection data={data.legal_description} />
      <CurrentDeedSection data={data.current_deed} />
      <JudgementsSection data={data.judgements} />
    </Page>
  </Document>
);
