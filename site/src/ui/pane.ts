/** The window of an app, cube by cube, from its middle on: the four petals of the Garden's sign, 253:38940. */
import type { Hole } from '../world/frame.ts';

/** Two letters for each cube, its column and its row, counted from `0` on. */
const cells = (written: string): readonly Hole[] => Array.from({ length: written.length / 2 }, (_, i) => [written.charCodeAt(2 * i) - 48, written.charCodeAt(2 * i + 1) - 48]);

export const PANE_WIDE: readonly Hole[] = cells('IAIBJAJBH@HCK@I@ICHAKAJ@JCHBKBKCH?HDG@L@I?IDGALAJ?JDGBLBK?KDGCLCG>GEF?M?H>HEF@M@I>IEFAMAJ>JEFBMBK>KEFCMCL>LEFDMDF=FFE>N>G=GFE?N?H=HFE@N@I=IFEANAJ=JFEBNBK=KFECNCL=LFEDNDM=MFEENEF<FGD>O>G<GGD?O?H<HGD@O@I<IGDAOAJ<JGDBOBK<KGDCOCL<LGDDODM<MGDEOEE;EHC=P=F;FHC>P>G;GHC?P?H;HHC@P@I;IHCAPAJ;JHCBPBK;KHCCPCL;LHCDPDM;MHCEPEN;NHCFPFF:FIB>Q>G:GIB?Q?H:HIB@Q@I:IIBAQAJ:JIBBQBK:KIBCQCL:LIBDQDM:MIBEQEF9FJA>R>G9GJA?R?H9HJA@R@I9IJAARAJ9JJABRBK9KJACRCL9LJADRDM9MJAEREG8GK@?S?H8HK@@S@I8IK@ASAJ8JK@BSBK8KK@CSCL8LK@DSDH7HL?@T@I7IL?ATAJ7JL?BTBK7KL?CTCI6IM>AUAJ6JM>BUBF>FEG?GDL?LDM>ME');
export const PANE_PHONE: readonly Hole[] = cells('7:7;8:8;797<6:9:898<6;9;686=59:9787=5:::888=5;:;989=5<:<575>48;8676>49;9777>4:;:878>4;;;979>4<;<:7:>4=;=565?38<8666?39<9767?3:<:868?3;<;969?3<<<:6:?3=<=656@29=9757@2:=:858@2;=;959@2<=<747A1:>:848A1;>;585=696<999<:8:=');
