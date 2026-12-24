import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { useAppearance } from "../appearance";
import { themeBackground, themeForeground, themeBorder } from "../themeColors";
import { confirmAction } from "../confirmAction";
import { friendlyDateTime, friendlyTime, localDay } from "../friendlyDates";
import { GroupTitle, List, ListRow, RowIcon, Summary } from "../components/CareKit";
import { useCare } from "../store";
import { useNav } from "./MainScreens";
import { Button, C, Icon, S } from "../ui";
import type { RootStack } from "../navigation";
import type { CareSpace } from "../careTeam";
import {
  chatCareSpaces, chatConversations, chatConversationById, chatCurrentUser, chatDelete,
  chatEdit, chatMarkRead, chatOpen, chatPage, chatPeople, chatReadStates,
  chatSearch, chatSend, chatSignalTyping, chatSubscribe, chatTypingStates, chatUnreadCount,
  mergeChatMessages, type ChatConversation, type ChatMessage, type ChatPerson, type ChatRead, type ChatTyping,
} from "../careChat";
import { chatResponseMatchesScope } from "../careChatHelpers";

const PURPLE = "#70338F";
const abbreviated = (value: string) => value.trim().split(/\s+/).map(x => x[0] ?? "").slice(0,2).join("").toUpperCase() || "•";
const notifyError = "Something went wrong. Check your connection and try again.";

function Avatar({ person, name, size = 38 }: { person?: ChatPerson; name: string; size?: number }) {
  const path = person?.avatar_url;
  if (path && /^https:\/\//i.test(path)) {
    return <Image source={{ uri: path }} style={{ width: size, height: size, borderRadius: size/2 }} />;
  }
  return <View style={{ width: size, height: size, borderRadius: size/2,
    backgroundColor: themeBackground("#DCC8EF"), alignItems: "center", justifyContent: "center" }}>
    <Text style={{ color: themeForeground("#58277C"), fontSize: size*0.31, fontFamily: "DMSans_700Bold" }}>{abbreviated(name)}</Text>
  </View>;
}

export function CareTeamChatScreen() {
  const nav = useNav();
  const route = useRoute<RouteProp<RootStack, "CareTeamChat">>();
  const { dark } = useAppearance();
  const { state } = useCare();
  const { width } = useWindowDimensions();
  const palette = {
    page: C.paper,
    card: dark ? "#292332" : "#FFFFFF",
    panel: dark ? "#332B40" : "#F5EDFA",
    bubble: dark ? "#3B304A" : "#F1E7F8",
    mine: dark ? "#774A9F" : PURPLE,
    ink: dark ? "#E8E0F0" : "#2B2037",
    secondary: dark ? "#BEB3CB" : "#74667F",
    border: dark ? "#4A3A58" : "#E9DDEE",
    mineText: "#FBF8FF",
  };
  const [spaces, setSpaces] = useState<CareSpace[]>([]);
  const [recipientId, setRecipientId] = useState<string | null>(route.params?.careRecipientId ?? state.careRecipientId);
  const [userId, setUserId] = useState("");
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [unread, setUnread] = useState<Record<string,number>>({});
  const [selected, setSelected] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reads, setReads] = useState<ChatRead[]>([]);
  const [typing, setTyping] = useState<ChatTyping[]>([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<ChatMessage[] | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);
  const nonceRef = useRef<string | null>(null);
  const lastTyping = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  const lastVisibleMessageId = useRef<string | null>(null);
  const activeId = selected?.id ?? null;
  const activeRecipientRef = useRef<string | null>(recipientId);
  const activeConversationRef = useRef<string | null>(activeId);
  // Keep request guards in sync even when an async request resolves between renders.
  useEffect(() => { activeRecipientRef.current = recipientId; }, [recipientId]);
  useEffect(() => { activeConversationRef.current = activeId; }, [activeId]);
  const isCurrentRecipient = (id: string) =>
    chatResponseMatchesScope(id, activeRecipientRef.current);
  const isCurrentConversation = (id: string) =>
    chatResponseMatchesScope(id, activeConversationRef.current);

  function closeConversation() {
    activeConversationRef.current = null;
    setSelected(null);
    setMessages([]); setReads([]); setTyping([]);
    setSearchResults(null); setSearch(""); setSearching(false); setOpenMessageId(null);
    setReplyTo(null); setEditing(null);
    setDraft(""); nonceRef.current = null;
  }

  function switchCareProfile(id: string) {
    activeRecipientRef.current = id;
    closeConversation();
    setRecipientId(id);
    setPeople([]); setConversations([]); setUnread({});
    setError("");
  }

  const personName = useCallback((id: string) => people.find(p=>p.user_id===id)?.full_name?.trim() || (id===userId ? "You" : "Caregiver"), [people,userId]);
  const recipientName = spaces.find(p=>p.careRecipientId===recipientId)?.careRecipientName || state.careRecipientName || "Care profile";

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [id, list] = await Promise.all([chatCurrentUser(), chatCareSpaces()]);
        if (!mounted) return;
        setUserId(id);
        setSpaces(list.filter(p => p.role !== "patient" || p.careRecipientId === recipientId));
        if (route.params?.conversationId) {
          const convo = await chatConversationById(route.params.conversationId);
          if (!mounted) return;
          if (!convo) { setError("This conversation is no longer available to your account."); return; }
          activeRecipientRef.current = convo.care_recipient_id;
          activeConversationRef.current = convo.id;
          setRecipientId(convo.care_recipient_id);
          setSelected(convo);
        } else if (!recipientId && list.length) {
          activeRecipientRef.current = list[0].careRecipientId;
          setRecipientId(list[0].careRecipientId);
        }
      } catch {
        if (mounted) setError("We could not open the chat. Check your internet connection. If it keeps happening, sign out and sign in again.");
      } finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted=false; };
  }, []);

  const loadRooms = useCallback(async (id: string) => {
    try {
      const groupId = await chatOpen(id);
      const [roster, rooms] = await Promise.all([chatPeople(id),chatConversations(id)]);
      if (!isCurrentRecipient(id)) return;
      // 'open' is idempotent and creates the shared group if this profile has no chat yet.
      if (!rooms.some(r=>r.id===groupId)) throw new Error("Group conversation unavailable");
      setPeople(roster);
      setConversations(rooms);
      if (userId) {
        const counts = await Promise.all(rooms.map(async room => {
          const states = await chatReadStates(room.id);
          const last = states.find(s=>s.user_id===userId)?.last_read_at ?? null;
          return [room.id, await chatUnreadCount(room.id,last,userId)] as const;
        }));
        if (isCurrentRecipient(id)) setUnread(Object.fromEntries(counts));
      }
    } catch {
      if (isCurrentRecipient(id)) {
        setError("We could not load this chat. Check your internet connection, then try again. If this keeps happening, your access may have changed.");
        setPeople([]); setConversations([]); setUnread({});
      }
    }
  }, [userId]);

  useEffect(() => {
    if (recipientId && userId) void loadRooms(recipientId);
  }, [recipientId,userId,loadRooms]);

  // Keep list badges current across devices even when no conversation is open.
  const listedRoomsKey = conversations.map(c=>c.id).join(",");
  useEffect(() => {
    if (selected || !recipientId || !listedRoomsKey) return;
    const rooms = listedRoomsKey.split(",");
    const unsubscribers = rooms.map(id => chatSubscribe(id,
      () => { void loadRooms(recipientId); },
      () => { void loadRooms(recipientId); }));
    return () => { unsubscribers.forEach(unsubscribe=>unsubscribe()); };
  }, [selected?.id, listedRoomsKey, recipientId, loadRooms]);

  const updateStatus = useCallback(async (id: string) => {
    try {
      const [nextReads,nextTyping] = await Promise.all([chatReadStates(id),chatTypingStates(id)]);
      if (!isCurrentConversation(id)) return;
      setReads(nextReads); setTyping(nextTyping);
    } catch { /* Access is rechecked on the next authoritative message fetch. */ }
  }, []);

  const refreshMessages = useCallback(async (id: string, markRead: boolean) => {
    if (!isCurrentConversation(id)) return;
    try {
      const latest = await chatPage(id);
      if (!isCurrentConversation(id)) return;
      setMessages(current => mergeChatMessages(current,latest));
      if (markRead) await chatMarkRead(id);
      if (!isCurrentConversation(id)) return;
      await updateStatus(id);
      if (recipientId && userId && isCurrentRecipient(recipientId))
        void loadRooms(recipientId);
    } catch {
      if (!isCurrentConversation(id)) return;
      setError("We could not update this conversation. Check your internet connection, then open it again.");
      closeConversation();
    }
  }, [recipientId,userId,loadRooms,updateStatus]);

  useEffect(() => {
    if (!activeId) { setMessages([]); setReads([]); setTyping([]); return; }
    let alive = true;
    activeConversationRef.current = activeId;
    setLoadingMessages(true); setMessages([]); setSearch(""); setSearchResults(null);
    const load = async () => {
      try {
        const initial = await chatPage(activeId);
        if (!alive || !isCurrentConversation(activeId)) return;
        setMessages(initial); setHasEarlier(initial.length===40);
        await chatMarkRead(activeId);
        if (alive && isCurrentConversation(activeId)) await updateStatus(activeId);
      } catch {
        if (alive && isCurrentConversation(activeId)) {
          setError("Could not open this conversation. Your access may have changed.");
          closeConversation();
        }
      } finally {
        if (alive && isCurrentConversation(activeId)) setLoadingMessages(false);
      }
    };
    void load();
    const unsubscribe = chatSubscribe(activeId,
      () => { if (alive) void refreshMessages(activeId,true); },
      () => { if (alive) void updateStatus(activeId); });
    const heartbeat = setInterval(() => {
      if (alive && AppState.currentState==="active") void refreshMessages(activeId,false);
    }, 30000);
    const foreground = AppState.addEventListener("change", status => {
      if (alive && status==="active") void refreshMessages(activeId,true);
    });
    return () => {
      alive=false; unsubscribe(); foreground.remove(); clearInterval(heartbeat);
      if (activeConversationRef.current === activeId) activeConversationRef.current = null;
    };
  }, [activeId,refreshMessages,updateStatus]);

  useEffect(() => {
    if (!activeId) return;
    const t = setInterval(() => setTyping(current=>[...current]), 2500);
    return () => clearInterval(t);
  }, [activeId]);

  const openRoom = (room: ChatConversation) => {
    lastVisibleMessageId.current = null;
    activeConversationRef.current = room.id;
    setError(""); setSelected(room); setDraft(""); setReplyTo(null); setEditing(null);
    setSearch(""); nonceRef.current=null;
    setUnread(prev=>({ ...prev,[room.id]:0 }));
  };

  const startDirect = async (peerId: string) => {
    if (!recipientId || !userId || peerId===userId) return;
    setBusy(true); setError("");
    try {
      const id=await chatOpen(recipientId,peerId);
      const rooms=await chatConversations(recipientId);
      if (!isCurrentRecipient(recipientId)) return;
      setConversations(rooms);
      const room=rooms.find(c=>c.id===id);
      if (room) openRoom(room);
    } catch {
      if (isCurrentRecipient(recipientId))
        setError("This person may no longer be on the care team.");
    }
    finally { setBusy(false); }
  };

  useEffect(() => {
    if (!selected || searchResults) return;
    const newest = messages[messages.length-1]?.id;
    if (!newest || newest === lastVisibleMessageId.current) return;
    lastVisibleMessageId.current = newest;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({animated: true}), 60);
    return () => clearTimeout(timer);
  }, [messages,selected?.id,searchResults]);

  const send = async () => {
    if (!selected || !draft.trim() || busy) return;
    if (draft.trim().length>2000) { setError("Messages must be 2,000 characters or less."); return; }
    const roomId = selected.id;
    const content = draft;
    const editingId = editing?.id;
    const replyId = replyTo?.id ?? null;
    setBusy(true); setError("");
    let persisted = false;
    try {
      if (editingId) {
        await chatEdit(editingId,content);
      } else {
        const nonce=nonceRef.current ?? (Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2));
        nonceRef.current=nonce;
        const sent=await chatSend(roomId,content,nonce,replyId);
        if (isCurrentConversation(roomId)) {
          setMessages(current=>mergeChatMessages(current,[sent]));
        }
      }
      persisted = true;
      if (isCurrentConversation(roomId)) {
        nonceRef.current=null; setDraft(""); setEditing(null); setReplyTo(null);
        await refreshMessages(roomId,true);
      }
    } catch {
      if (isCurrentConversation(roomId)) {
        setError(persisted
          ? "Your message was saved, but the chat could not refresh. Reopen the conversation."
          : "Your message was not confirmed as saved. Press send again without changing it.");
      }
    } finally { setBusy(false); }
  };

  const remove = async (message: ChatMessage) => {
    if (busy || message.sender_id!==userId) return;
    const confirmed = await confirmAction({
      title: "Remove this message?",
      message: "It will be removed for everyone in this conversation. This cannot be undone.",
      confirmLabel: "Yes, remove it",
      cancelLabel: "Keep it",
    });
    if (!confirmed) return;
    setBusy(true);
    try { await chatDelete(message.id); if (selected) await refreshMessages(selected.id,true); }
    catch { if (selected?.id === activeConversationRef.current) setError("Could not remove the message."); }
    finally { setBusy(false); }
  };

  const searchHistory = async () => {
    if (!selected) return;
    const roomId = selected.id;
    const term = search.trim();
    setError("");
    try {
      const result = term ? await chatSearch(roomId,term) : null;
      if (isCurrentConversation(roomId)) setSearchResults(result);
    } catch {
      if (isCurrentConversation(roomId)) setError("Search is unavailable right now.");
    }
  };
  const loadEarlier = async () => {
    if (!selected || busy || !messages.length) return;
    const roomId = selected.id;
    setBusy(true);
    try {
      const older=await chatPage(roomId,messages[0].created_at);
      if (!isCurrentConversation(roomId)) return;
      setHasEarlier(older.length===40);
      setMessages(current=>mergeChatMessages(older,current));
    } catch {
      if (isCurrentConversation(roomId)) setError("Could not load earlier messages.");
    }
    finally { setBusy(false); }
  };

  const noteTyping = (value: string) => {
    setDraft(value); nonceRef.current=null;
    if (!selected || !value.trim() || Date.now()-lastTyping.current<3000) return;
    lastTyping.current=Date.now();
    void chatSignalTyping(selected.id).catch(()=>{});
  };

  const card=(extra:object={})=>({
    backgroundColor:palette.card,borderRadius:23,borderWidth:1,borderColor:palette.border,
    padding:16, ...(Platform.OS==="web" ? {boxShadow:dark?"0 8px 30px rgba(0,0,0,0.14)":"0 8px 28px rgba(90,52,110,0.07)"} : {elevation:1}), ...extra,
  } as any);
  const activePeer=selected?.kind==="direct" ? (selected.direct_user_a===userId?selected.direct_user_b:selected.direct_user_a) : null;
  const chatTitle=selected?.kind==="group" ? recipientName+"’s care team" : activePeer ? personName(activePeer) : "Team chat";
  const shown=searchResults??messages;
  const chatting=new Set(conversations.filter(room=>room.kind==="direct").flatMap(room=>[room.direct_user_a,room.direct_user_b]));
  const newPeople=people.filter(p=>p.user_id!==userId && !chatting.has(p.user_id));
  const recentlyTyping=typing.filter(t=>t.user_id!==userId && Date.now()-new Date(t.typed_at).getTime()<6500);
  const otherRead=reads.filter(r=>r.user_id!==userId);
  const wide=Math.min(width,860);
  const topButton=(label:string,icon:"arrow-back-outline"|"search-outline"|"close-outline",action:()=>void)=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action} style={{width:46,height:46,alignItems:"center",justifyContent:"center",borderRadius:23,backgroundColor:palette.panel}}>
      <Icon name={icon} size={22} color={palette.ink}/>
    </Pressable>;

  const action=(label:string,icon:string,run:()=>void)=>
    <Pressable accessibilityRole="button" accessibilityLabel={label+" message"} onPress={run}
      style={{minHeight:44,flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:12,borderRadius:22,backgroundColor:palette.panel}}>
      <Icon name={icon} size={16} color={palette.ink}/>
      <Text style={{color:palette.ink,fontFamily:"DMSans_600SemiBold",fontSize:13}}>{label}</Text>
    </Pressable>;

  return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:palette.page}}>
    <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1}} keyboardVerticalOffset={Platform.OS==="ios"?10:0}>
      <View style={{flex:1,width:"100%",maxWidth:wide,alignSelf:"center"}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:12,padding:16,paddingBottom:12}}>
          {topButton("Back", "arrow-back-outline", () => selected ? closeConversation() : nav.goBack())}
          <View style={{flex:1}}>
            <Text style={{color:palette.ink,fontSize:20,fontFamily:"DMSans_700Bold"}} numberOfLines={1}>
              {selected ? chatTitle : "Team chat"}
            </Text>
            {selected && <Text style={{fontFamily:"DMSans_400Regular",color:palette.secondary,fontSize:13,marginTop:2}}>
              {selected.kind==="group" ? "Everyone on the care team" : "Only you two can read this"}
            </Text>}
          </View>
          {selected && topButton(searching?"Close search":"Search messages",searching?"close-outline":"search-outline",()=>{
            if (searching) { setSearch(""); setSearchResults(null); }
            setSearching(!searching);
          })}
        </View>
        {Boolean(error) && <Text accessibilityRole="alert" style={{fontFamily:"DMSans_400Regular",marginHorizontal:16,marginBottom:8,color:dark?"#F3B7CA":"#A52D57",fontSize:13}}>{error}</Text>}
        {!selected ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:38,gap:16}}>
          <Summary title="Talk to the care team" />
          {loading && <ActivityIndicator color={palette.mine}/>}
          {spaces.length>1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:3}}>
            {spaces.map(p=><Pressable key={p.careRecipientId} accessibilityRole="button" onPress={()=>switchCareProfile(p.careRecipientId)}
              style={{paddingHorizontal:15,paddingVertical:10,borderRadius:18,backgroundColor:recipientId===p.careRecipientId?palette.mine:palette.card,borderWidth:1,borderColor:palette.border}}>
              <Text style={{color:recipientId===p.careRecipientId?palette.mineText:palette.ink,fontFamily:"DMSans_600SemiBold"}}>{p.careRecipientName}</Text>
            </Pressable>)}
          </ScrollView>}
          {!recipientId && !loading && <View style={card()}><Text style={{fontFamily:"DMSans_400Regular",color:palette.ink}}>Join a care team first. Then you can chat here.</Text></View>}
          {recipientId && Boolean(error) && !conversations.length &&
            <Button title="Try again" onPress={()=>{setError("");void loadRooms(recipientId);}}/>}
          {recipientId && !(error && !conversations.length) && <>
            {!!conversations.length && <List>
              {conversations.map(room=>{
                const peer=room.kind==="direct"?(room.direct_user_a===userId?room.direct_user_b:room.direct_user_a):null;
                const label=room.kind==="group"?"Everyone":peer?personName(peer):"Private chat";
                const waiting=unread[room.id]||0;
                return <ListRow key={room.id} title={label}
                  left={room.kind==="group"?<RowIcon name="people-outline"/>:<Avatar person={people.find(p=>p.user_id===peer)} name={label} size={42}/>}
                  detail={room.kind==="group"?"The whole care team":"Only you two"}
                  label={`Open chat with ${label}${waiting?`, ${waiting} new`:""}`}
                  right={waiting?<View style={{backgroundColor:palette.mine,borderRadius:13,minWidth:26,height:26,alignItems:"center",justifyContent:"center",paddingHorizontal:6}}>
                    <Text style={{color:palette.mineText,fontFamily:"DMSans_700Bold",fontSize:13}}>{waiting>99?"99+":waiting}</Text></View>:undefined}
                  onPress={()=>openRoom(room)}/>;
              })}
            </List>}
            {!!newPeople.length && <>
              <GroupTitle>Start a private chat</GroupTitle>
              <List>
                {newPeople.map(p=><ListRow key={p.user_id} title={personName(p.user_id)}
                  left={<Avatar person={p} name={personName(p.user_id)} size={42}/>}
                  label={"Start a private chat with "+personName(p.user_id)}
                  onPress={busy?undefined:()=>void startDirect(p.user_id)}/>)}
              </List>
            </>}
            {!people.some(p=>p.user_id!==userId) && !!conversations.length &&
              <Text style={S.body}>When someone joins your care team, you can chat with them here.</Text>}
            <Text style={S.small}>No one watches this chat for emergencies. In an emergency, call your local emergency number.</Text>
          </>}
        </ScrollView> : <>
          {searching && <View style={{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:16,paddingBottom:10}}>
            <TextInput value={search} onChangeText={setSearch} onSubmitEditing={()=>void searchHistory()}
              placeholder="Find a word" accessibilityLabel="Find a word in this chat" autoFocus placeholderTextColor={palette.secondary}
              style={{flex:1,backgroundColor:palette.panel,color:palette.ink,borderRadius:16,paddingHorizontal:14,paddingVertical:12,fontSize:16,fontFamily:"DMSans_400Regular"}}/>
            <Pressable onPress={()=>void searchHistory()} accessibilityRole="button" accessibilityLabel="Search messages" style={{padding:9}}><Icon name="search-outline" color={palette.mine} size={22}/></Pressable>
          </View>}
          {loadingMessages && <ActivityIndicator color={palette.mine}/>}
          <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS==="ios"} style={{flex:1}}
            contentContainerStyle={{paddingHorizontal:16,paddingVertical:15,flexGrow:1,justifyContent:"flex-end",gap:11}}
            onContentSizeChange={()=>{if(!searchResults && messages.length && !lastVisibleMessageId.current) scrollRef.current?.scrollToEnd({animated:false});}}>
            {hasEarlier && !searchResults && <Pressable onPress={()=>void loadEarlier()} disabled={busy} style={{alignSelf:"center",padding:12}}>
              <Text style={{color:palette.mine,fontFamily:"DMSans_600SemiBold"}}>See older messages</Text>
            </Pressable>}
            {!shown.length && <View style={card({alignItems:"center",marginTop:24})}>
              <Icon name="chatbubbles-outline" color={palette.mine} size={34}/>
              <Text style={{color:palette.ink,fontFamily:"DMSans_700Bold",marginTop:8}}>{searchResults?"Nothing found":"Say hello"}</Text>
              <Text style={{fontFamily:"DMSans_400Regular",color:palette.secondary,textAlign:"center",marginTop:5}}>{searchResults?"Try another word.":"Only the people in this chat can read it."}</Text>
            </View>}
            {shown.map(m=>{
              const mine=m.sender_id===userId, deleted=!!m.deleted_at;
              const sender=personName(m.sender_id);
              const replied=messages.find(x=>x.id===m.reply_to);
              const seenBy=mine?otherRead.filter(r=>new Date(r.last_read_at).getTime()>=new Date(m.created_at).getTime()).length:0;
              return <View key={m.id} style={{maxWidth:"88%",alignSelf:mine?"flex-end":"flex-start",gap:4}}>
                {!mine && <View style={{flexDirection:"row",alignItems:"center",gap:7,marginBottom:2}}>
                  <Avatar person={people.find(p=>p.user_id===m.sender_id)} name={sender} size={23}/>
                  <Text style={{color:palette.secondary,fontSize:13,fontFamily:"DMSans_600SemiBold"}}>{sender}</Text>
                </View>}
                <Pressable accessibilityRole="button" accessibilityHint="Shows what you can do with this message" disabled={deleted||!!searchResults}
                  onPress={()=>setOpenMessageId(current=>current===m.id?null:m.id)}
                  style={{paddingHorizontal:14,paddingVertical:11,borderRadius:18,borderBottomRightRadius:mine?5:18,borderBottomLeftRadius:mine?18:5,
                  backgroundColor:mine?palette.mine:palette.bubble}}>
                  {replied && <Text numberOfLines={2} style={{fontFamily:"DMSans_400Regular",color:mine?"#EEDFF7":palette.secondary,fontSize:13,marginBottom:7,paddingLeft:8,borderLeftWidth:2,borderLeftColor:mine?themeBorder("#EEDFF7"):palette.mine}}>
                    ↳ {personName(replied.sender_id)}: {replied.deleted_at?"Message removed":replied.body}
                  </Text>}
                  <Text style={{fontFamily:"DMSans_400Regular",fontSize:15.5,lineHeight:22,color:mine?palette.mineText:palette.ink,fontStyle:deleted?"italic":"normal"}}>{deleted?"Message removed":m.body}</Text>
                  <Text style={{fontFamily:"DMSans_400Regular",marginTop:4,fontSize:13,color:mine?"#EBDCF5":palette.secondary,textAlign:"right"}}>
                    {(localDay(new Date(m.created_at))===localDay(new Date())?friendlyTime(m.created_at):friendlyDateTime(m.created_at))}{m.edited_at&&!deleted?" · changed":""}{mine&&seenBy?" · Read":""}
                  </Text>
                </Pressable>
                {openMessageId===m.id && !deleted && !searchResults && <View style={{flexDirection:"row",gap:8,justifyContent:mine?"flex-end":"flex-start"}}>
                  {action("Reply","arrow-undo-outline",()=>{setOpenMessageId(null);setReplyTo(m);if(editing)setDraft("");setEditing(null);})}
                  {mine && action("Change","create-outline",()=>{setOpenMessageId(null);setEditing(m);setReplyTo(null);setDraft(m.body??"");})}
                  {mine && action("Remove","trash-outline",()=>void remove(m))}
                </View>}
              </View>;
            })}
          </ScrollView>
          {!!recentlyTyping.length && <Text style={{fontFamily:"DMSans_400Regular",paddingHorizontal:18,paddingBottom:4,color:palette.secondary,fontSize:13}}>
            {recentlyTyping.map(t=>personName(t.user_id)).join(", ")} {recentlyTyping.length===1?"is":"are"} writing…
          </Text>}
          <View style={{paddingHorizontal:15,paddingTop:10,paddingBottom:Platform.OS==="web"?14:8,borderTopWidth:1,borderTopColor:palette.border,backgroundColor:palette.card}}>
            {(replyTo||editing) && <View style={{flexDirection:"row",alignItems:"center",padding:9,marginBottom:8,backgroundColor:palette.panel,borderRadius:13}}>
              <Text numberOfLines={1} style={{fontFamily:"DMSans_400Regular",flex:1,color:palette.secondary,fontSize:13}}>{editing?"Changing your message":`Replying to ${personName(replyTo!.sender_id)}: ${replyTo!.body??""}`}</Text>
              <Pressable onPress={()=>{setReplyTo(null);setEditing(null);setDraft("");}} accessibilityLabel="Cancel reply or edit" accessibilityRole="button"><Icon name="close-circle-outline" color={palette.secondary} size={22}/></Pressable>
            </View>}
            <View style={{flexDirection:"row",gap:10,alignItems:"flex-end"}}>
              <TextInput multiline value={draft} maxLength={2000} onChangeText={noteTyping} editable={!busy}
                accessibilityLabel="Message your care team" placeholder="Write a message" placeholderTextColor={palette.secondary}
                style={{flex:1,minHeight:46,maxHeight:130,paddingVertical:12,paddingHorizontal:15,borderRadius:20,
                  backgroundColor:palette.panel,color:palette.ink,textAlignVertical:"top",fontSize:16,fontFamily:"DMSans_400Regular"}}/>
              <Pressable onPress={()=>void send()} disabled={!draft.trim()||busy}
                accessibilityLabel={editing?"Save edited message":"Send message"} accessibilityRole="button"
                style={{width:48,height:48,borderRadius:24,backgroundColor:palette.mine,alignItems:"center",justifyContent:"center",opacity:busy||!draft.trim()?0.5:1}}>
                <Icon name={editing?"checkmark":"arrow-up"} color={palette.mineText} size={22}/>
              </Pressable>
            </View>
          </View>
        </>}
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
